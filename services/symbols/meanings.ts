import type { Tradition } from '@prisma/client';

import { SEED_SYMBOLS } from '@/content/symbols';
import { prisma } from '@/db/client';

export interface SymbolMeaningView {
  symbolSlug: string;
  canonicalName: string;
  tradition: Tradition;
  meaning: string;
  positiveThemes: string[];
  negativeThemes: string[];
  contextRules: string[];
  /** Ids of reference documents this meaning draws on. */
  referenceIds: string[];
  locale: string;
}

/**
 * Load symbol meanings for a set of slugs.
 *
 * Database rows (editable from /admin/symbols) take precedence; the curated
 * content pack acts as the baseline so the pipeline still works on an empty
 * database and in tests.
 */
export async function loadSymbolMeanings(
  slugs: readonly string[],
  locale = 'en',
): Promise<Map<string, SymbolMeaningView[]>> {
  const result = new Map<string, SymbolMeaningView[]>();
  if (slugs.length === 0) return result;

  const rows = await prisma.symbolMeaning.findMany({
    where: { symbol: { slug: { in: [...slugs] } }, locale },
    select: {
      tradition: true,
      meaning: true,
      positiveThemes: true,
      negativeThemes: true,
      contextRules: true,
      referenceIds: true,
      locale: true,
      symbol: { select: { slug: true, canonicalName: true } },
    },
  });

  for (const row of rows) {
    const slug = row.symbol.slug;
    const list = result.get(slug) ?? [];
    list.push({
      symbolSlug: slug,
      canonicalName: row.symbol.canonicalName,
      tradition: row.tradition,
      meaning: row.meaning,
      positiveThemes: row.positiveThemes,
      negativeThemes: row.negativeThemes,
      contextRules: row.contextRules,
      referenceIds: row.referenceIds,
      locale: row.locale,
    });
    result.set(slug, list);
  }

  // Fall back to the curated pack for anything the database does not cover.
  const seedBySlug = new Map(SEED_SYMBOLS.map((symbol) => [symbol.slug, symbol]));
  for (const slug of slugs) {
    if ((result.get(slug)?.length ?? 0) > 0) continue;
    const seed = seedBySlug.get(slug);
    if (!seed) continue;
    result.set(
      slug,
      seed.meanings.map((meaning) => ({
        symbolSlug: seed.slug,
        canonicalName: seed.canonicalName,
        tradition: meaning.tradition,
        meaning: meaning.meaning,
        positiveThemes: meaning.positiveThemes,
        negativeThemes: meaning.negativeThemes,
        contextRules: meaning.contextRules,
        referenceIds: [],
        locale: 'en',
      })),
    );
  }

  return result;
}

/** Tradition preference per perspective section, most specific first. */
export const SECTION_TRADITIONS = {
  psychological: ['MODERN_PSYCHOLOGY', 'FREUDIAN', 'NEUROSCIENCE'],
  traditional: ['CLASSICAL_ARABIC', 'ISLAMIC', 'FOLKLORE', 'RELIGIOUS'],
  jungian: ['JUNGIAN'],
  symbolic: ['CULTURAL', 'MYTHOLOGY', 'RELIGIOUS', 'GENERAL'],
} as const satisfies Record<string, readonly Tradition[]>;

export function pickMeaningForTradition(
  meanings: readonly SymbolMeaningView[],
  traditions: readonly Tradition[],
): SymbolMeaningView | null {
  for (const tradition of traditions) {
    const match = meanings.find((meaning) => meaning.tradition === tradition);
    if (match) return match;
  }
  return meanings.find((meaning) => meaning.tradition === 'GENERAL') ?? null;
}

export function humanizeTradition(tradition: Tradition): string {
  const labels: Record<Tradition, string> = {
    CLASSICAL_ARABIC: 'Classical Arabic',
    ISLAMIC: 'Islamic tradition',
    JUNGIAN: 'Jungian',
    FREUDIAN: 'Psychoanalytic',
    MODERN_PSYCHOLOGY: 'Modern psychology',
    MYTHOLOGY: 'Mythology',
    FOLKLORE: 'Folklore',
    CULTURAL: 'Cultural symbolism',
    RELIGIOUS: 'Religious symbolism',
    NEUROSCIENCE: 'Sleep science',
    GENERAL: 'General',
  };
  return labels[tradition] ?? 'General';
}
