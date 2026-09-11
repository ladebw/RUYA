import type { Prisma, SymbolCategory } from '@prisma/client';

import { prisma } from '@/db/client';
import { getTaxonomyIndex } from '@/services/symbols/taxonomy';

export const SYMBOL_DETAIL_SELECT = {
  id: true,
  slug: true,
  canonicalName: true,
  description: true,
  category: true,
  languages: true,
  popularity: true,
  relatedSymbols: true,
  isCurated: true,
  updatedAt: true,
  aliases: { select: { alias: true, language: true } },
  meanings: {
    select: {
      id: true,
      tradition: true,
      locale: true,
      meaning: true,
      positiveThemes: true,
      negativeThemes: true,
      contextRules: true,
      referenceIds: true,
    },
    orderBy: { tradition: 'asc' as const },
  },
} satisfies Prisma.SymbolSelect;

export type SymbolDetail = Prisma.SymbolGetPayload<{ select: typeof SYMBOL_DETAIL_SELECT }>;

export async function getSymbolBySlug(slug: string): Promise<SymbolDetail | null> {
  return prisma.symbol.findUnique({ where: { slug }, select: SYMBOL_DETAIL_SELECT });
}

export async function getSymbolsBySlugs(slugs: readonly string[]): Promise<SymbolDetail[]> {
  if (slugs.length === 0) return [];
  return prisma.symbol.findMany({
    where: { slug: { in: [...slugs] } },
    select: SYMBOL_DETAIL_SELECT,
  });
}

export interface SymbolSearchOptions {
  query?: string;
  category?: SymbolCategory | null;
  limit?: number;
  offset?: number;
}

export interface SymbolSearchResult {
  symbols: SymbolDetail[];
  total: number;
}

/**
 * Search the symbol library by canonical name, alias or description.
 * Uses the taxonomy index to expand a query into known aliases first, so
 * searching "serpent" finds the snake entry.
 */
export async function searchSymbols(options: SymbolSearchOptions = {}): Promise<SymbolSearchResult> {
  const limit = Math.min(60, Math.max(1, options.limit ?? 24));
  const offset = Math.max(0, options.offset ?? 0);

  const where: Prisma.SymbolWhereInput = {};

  if (options.category) where.category = options.category;

  const rawQuery = options.query?.trim();
  if (rawQuery && rawQuery.length > 0) {
    const index = getTaxonomyIndex();
    const lower = rawQuery.toLowerCase();
    const expanded = new Set<string>([lower]);

    for (const [term, slug] of index.termToSlug) {
      if (term.includes(lower) || lower.includes(term)) {
        expanded.add(term);
        const entry = index.bySlug.get(slug);
        if (entry) {
          for (const candidate of entry.terms) expanded.add(candidate);
        }
      }
    }

    const terms = Array.from(expanded).slice(0, 12);

    where.OR = [
      { canonicalName: { contains: rawQuery, mode: 'insensitive' } },
      { slug: { contains: rawQuery.toLowerCase() } },
      { description: { contains: rawQuery, mode: 'insensitive' } },
      { aliases: { some: { alias: { in: terms } } } },
      { aliases: { some: { alias: { contains: rawQuery, mode: 'insensitive' } } } },
    ];
  }

  const [symbols, total] = await Promise.all([
    prisma.symbol.findMany({
      where,
      select: SYMBOL_DETAIL_SELECT,
      orderBy: [{ popularity: 'desc' }, { canonicalName: 'asc' }],
      skip: offset,
      take: limit,
    }),
    prisma.symbol.count({ where }),
  ]);

  return { symbols, total };
}

export interface SymbolCategoryCount {
  category: SymbolCategory;
  count: number;
}

export async function getSymbolCategoryCounts(): Promise<SymbolCategoryCount[]> {
  const rows = await prisma.symbol.groupBy({
    by: ['category'],
    _count: { _all: true },
    orderBy: { _count: { category: 'desc' } },
  });

  return rows.map((row) => ({ category: row.category, count: row._count._all }));
}

export interface UserSymbolOccurrence {
  dreamId: string;
  dreamTitle: string;
  dreamDate: Date;
  context: string | null;
}

/**
 * The dreamer's own dreams containing a symbol.
 * Scoped by `userId` — this is the only way dream content is ever surfaced on a
 * symbol page, and it is never visible to anyone else.
 */
export async function getUserSymbolOccurrences(
  userId: string,
  slug: string,
  limit = 20,
): Promise<{ occurrences: UserSymbolOccurrence[]; total: number }> {
  const [rows, total] = await Promise.all([
    prisma.dreamSymbol.findMany({
      where: { userId, slug, dream: { isDraft: false } },
      select: {
        context: true,
        dreamId: true,
        dream: { select: { title: true, dreamDate: true } },
      },
      orderBy: { dream: { dreamDate: 'desc' } },
      take: limit,
    }),
    prisma.dreamSymbol.count({ where: { userId, slug, dream: { isDraft: false } } }),
  ]);

  return {
    occurrences: rows.map((row) => ({
      dreamId: row.dreamId,
      dreamTitle: row.dream.title,
      dreamDate: row.dream.dreamDate,
      context: row.context,
    })),
    total,
  };
}

export async function getRelatedSymbols(symbol: SymbolDetail): Promise<SymbolDetail[]> {
  if (symbol.relatedSymbols.length === 0) return [];
  return prisma.symbol.findMany({
    where: { slug: { in: symbol.relatedSymbols } },
    select: SYMBOL_DETAIL_SELECT,
    take: 8,
  });
}

// ---------------------------------------------------------------------------
// Admin operations
// ---------------------------------------------------------------------------

export interface SymbolUpsertInput {
  slug: string;
  canonicalName: string;
  description: string;
  category: SymbolCategory;
  aliases: string[];
  languages: string[];
}

export async function upsertSymbol(input: SymbolUpsertInput): Promise<string> {
  const symbol = await prisma.symbol.upsert({
    where: { slug: input.slug },
    create: {
      slug: input.slug,
      canonicalName: input.canonicalName,
      description: input.description,
      category: input.category,
      languages: input.languages,
      isCurated: false,
    },
    update: {
      canonicalName: input.canonicalName,
      description: input.description,
      category: input.category,
      languages: input.languages,
    },
    select: { id: true },
  });

  const uniqueAliases = Array.from(new Set(input.aliases.map((alias) => alias.trim()).filter(Boolean)));
  await prisma.symbolAlias.deleteMany({ where: { symbolId: symbol.id } });
  if (uniqueAliases.length > 0) {
    await prisma.symbolAlias.createMany({
      data: uniqueAliases.map((alias) => ({ symbolId: symbol.id, alias: alias.toLowerCase() })),
      skipDuplicates: true,
    });
  }

  return symbol.id;
}

export async function upsertSymbolMeaning(input: {
  symbolId: string;
  tradition: Prisma.SymbolMeaningCreateInput['tradition'];
  locale: string;
  meaning: string;
  positiveThemes: string[];
  negativeThemes: string[];
  contextRules: string[];
  referenceIds: string[];
}): Promise<string> {
  const record = await prisma.symbolMeaning.upsert({
    where: {
      symbolId_tradition_locale: {
        symbolId: input.symbolId,
        tradition: input.tradition,
        locale: input.locale,
      },
    },
    create: {
      symbolId: input.symbolId,
      tradition: input.tradition,
      locale: input.locale,
      meaning: input.meaning,
      positiveThemes: input.positiveThemes,
      negativeThemes: input.negativeThemes,
      contextRules: input.contextRules,
      referenceIds: input.referenceIds,
    },
    update: {
      meaning: input.meaning,
      positiveThemes: input.positiveThemes,
      negativeThemes: input.negativeThemes,
      contextRules: input.contextRules,
      referenceIds: input.referenceIds,
    },
    select: { id: true },
  });

  return record.id;
}

/**
 * Merge duplicate symbols: dream references and aliases move to the survivor,
 * and the duplicate is removed.
 */
export async function mergeSymbols(sourceId: string, targetId: string): Promise<void> {
  if (sourceId === targetId) return;

  const source = await prisma.symbol.findUnique({
    where: { id: sourceId },
    select: { slug: true, aliases: { select: { alias: true, language: true } }, meanings: { select: { tradition: true, locale: true } } },
  });

  if (!source) return;

  await prisma.$transaction(async (tx) => {
    await tx.dreamSymbol.updateMany({
      where: { symbolId: sourceId },
      data: { symbolId: targetId },
    });

    for (const alias of source.aliases) {
      await tx.symbolAlias.upsert({
        where: { symbolId_alias: { symbolId: targetId, alias: alias.alias } },
        create: { symbolId: targetId, alias: alias.alias, language: alias.language },
        update: {},
      });
    }

    // Meanings that would collide are dropped rather than overwritten.
    const targetMeanings = await tx.symbolMeaning.findMany({
      where: { symbolId: targetId },
      select: { tradition: true, locale: true },
    });
    const existing = new Set(
      targetMeanings.map((meaning) => `${meaning.tradition}:${meaning.locale}`),
    );

    for (const meaning of source.meanings) {
      if (existing.has(`${meaning.tradition}:${meaning.locale}`)) continue;
      await tx.symbolMeaning.updateMany({
        where: { symbolId: sourceId, tradition: meaning.tradition, locale: meaning.locale },
        data: { symbolId: targetId },
      });
    }

    await tx.symbolMeaning.deleteMany({ where: { symbolId: sourceId } });
    await tx.symbol.delete({ where: { id: sourceId } });
  });
}

export async function deleteSymbol(symbolId: string): Promise<void> {
  await prisma.symbol.delete({ where: { id: symbolId } });
}

export async function listSymbolsForAdmin(limit = 100) {
  return prisma.symbol.findMany({
    select: {
      id: true,
      slug: true,
      canonicalName: true,
      category: true,
      popularity: true,
      isCurated: true,
      updatedAt: true,
      _count: { select: { meanings: true, dreamSymbols: true, aliases: true } },
    },
    orderBy: [{ popularity: 'desc' }, { canonicalName: 'asc' }],
    take: limit,
  });
}
