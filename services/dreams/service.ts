import type { Dream, DreamSource, InterpretationStyle, Prisma } from '@prisma/client';

import { prisma } from '@/db/client';
import { countWords, startOfDay, addDays, toDayKey } from '@/lib/utils';
import { embedText } from '@/services/ai';
import { cosineSimilarity } from '@/services/ai/embeddings';
import { extractDreamEntities, suggestDreamTitle } from '@/services/symbols/extractor';
import { getTaxonomyIndex } from '@/services/symbols/taxonomy';

export const DREAM_CARD_SELECT = {
  id: true,
  title: true,
  content: true,
  dreamDate: true,
  createdAt: true,
  updatedAt: true,
  isFavorite: true,
  recurring: true,
  lucid: true,
  nightmare: true,
  isDraft: true,
  wordCount: true,
  defaultStyle: true,
  source: true,
  symbols: {
    select: { slug: true, canonicalName: true, category: true, salience: true },
    orderBy: { salience: 'desc' as const },
    take: 4,
  },
  emotions: {
    select: { label: true, intensity: true, valence: true },
    orderBy: { intensity: 'desc' as const },
    take: 3,
  },
  interpretations: {
    select: { id: true, style: true, status: true, title: true, summary: true, createdAt: true },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
} satisfies Prisma.DreamSelect;

export type DreamCard = Prisma.DreamGetPayload<{ select: typeof DREAM_CARD_SELECT }>;

export interface DreamListFilters {
  filter?: 'all' | 'interpreted' | 'journal' | 'recurring' | 'favorites';
  from?: Date | null;
  to?: Date | null;
  emotion?: string | null;
  symbol?: string | null;
  search?: string | null;
  sort?: 'newest' | 'oldest' | 'longest';
  page?: number;
  pageSize?: number;
}

/**
 * List a user's dreams.
 *
 * `userId` is always part of the WHERE clause — there is no code path that can
 * read another account's rows.
 */
export async function listDreams(
  userId: string,
  filters: DreamListFilters = {},
): Promise<{ dreams: DreamCard[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? 20));

  const where: Prisma.DreamWhereInput = { userId, isDraft: false };

  if (filters.filter === 'interpreted') {
    where.interpretations = { some: { status: 'READY' } };
  } else if (filters.filter === 'journal') {
    where.interpretations = { none: {} };
  } else if (filters.filter === 'recurring') {
    where.recurring = true;
  } else if (filters.filter === 'favorites') {
    where.isFavorite = true;
  }

  if (filters.from || filters.to) {
    where.dreamDate = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  if (filters.emotion) {
    where.emotions = { some: { label: filters.emotion } };
  }

  if (filters.symbol) {
    where.symbols = { some: { slug: filters.symbol } };
  }

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { content: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.DreamOrderByWithRelationInput =
    filters.sort === 'oldest'
      ? { dreamDate: 'asc' }
      : filters.sort === 'longest'
        ? { wordCount: 'desc' }
        : { dreamDate: 'desc' };

  const [dreams, total] = await Promise.all([
    prisma.dream.findMany({
      where,
      select: DREAM_CARD_SELECT,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.dream.count({ where }),
  ]);

  return { dreams, total, page, pageSize };
}

/** Ownership-enforced single dream read. */
export async function getDream(userId: string, dreamId: string) {
  return prisma.dream.findFirst({
    where: { id: dreamId, userId },
    include: {
      symbols: { orderBy: { salience: 'desc' } },
      emotions: { orderBy: { intensity: 'desc' } },
      themes: { orderBy: { weight: 'desc' } },
      interpretations: {
        orderBy: { createdAt: 'desc' },
        include: {
          citations: {
            include: {
              document: { select: { id: true, title: true, author: true, tradition: true } },
            },
          },
        },
      },
      relationsA: { include: { dreamB: { select: DREAM_CARD_SELECT } } },
      relationsB: { include: { dreamA: { select: DREAM_CARD_SELECT } } },
      journalEntries: { orderBy: { createdAt: 'desc' } },
    },
  });
}

export type DreamDetail = NonNullable<Awaited<ReturnType<typeof getDream>>>;

export interface CreateDreamInput {
  title?: string;
  content: string;
  dreamDate?: Date;
  style?: InterpretationStyle;
  source?: DreamSource;
  language?: string;
  isDraft?: boolean;
  sleepQuality?: number | null;
  moodAfterWaking?: string | null;
  /** Detected reading topic, kept internal. */
  intent?: string | null;
  /** Every detected topic, strongest first. */
  topics?: string[];
}

export interface CreatedDreamEntities {
  symbols: Array<{ slug: string; rawTerm: string; canonicalName: string; category: string; occurrences: number; salience: number; context: string | null }>;
  emotions: Array<{ label: string; intensity: number; valence: number }>;
  themes: string[];
  people: string[];
  places: string[];
  normalizedText: string;
  wordCount: number;
  title: string;
}

/**
 * Persist a dream plus everything RUYA extracted from it, in one transaction.
 * The caller decides whether to interpret it afterwards.
 */
export async function createDreamWithEntities(
  userId: string,
  input: CreateDreamInput,
): Promise<{ dream: Dream; entities: CreatedDreamEntities }> {
  const extraction = extractDreamEntities(input.content, { index: getTaxonomyIndex() });
  const taxonomy = getTaxonomyIndex();

  const title =
    input.title?.trim() ||
    suggestDreamTitle(extraction, input.content.split(/\s+/u).slice(0, 4).join(' ') || 'Untitled dream');

  const text = input.content.trim();

  const dream = await prisma.dream.create({
    data: {
      userId,
      title: title.slice(0, 120),
      content: text,
      normalizedText: extraction.normalizedText,
      language: input.language ?? 'en',
      dreamDate: input.dreamDate ?? new Date(),
      source: input.source ?? 'TEXT',
      isDraft: input.isDraft ?? false,
      wordCount: countWords(text),
      defaultStyle: input.style ?? 'BALANCED',
      intent: input.intent ?? null,
      topics: input.topics ?? [],
      sleepQuality: input.sleepQuality ?? null,
      moodAfterWaking: input.moodAfterWaking ?? null,
      symbols: {
        create: extraction.symbols.map((symbol) => ({
          userId,
          rawTerm: symbol.rawTerm,
          canonicalName: symbol.canonicalName,
          slug: symbol.slug,
          category: symbol.category,
          occurrences: symbol.occurrences,
          salience: symbol.salience,
          context: symbol.context,
        })),
      },
      emotions: {
        create: extraction.emotions.map((emotion) => ({
          userId,
          label: emotion.label,
          intensity: emotion.intensity,
          valence: emotion.valence,
        })),
      },
      themes: {
        create: extraction.themes.map((theme) => ({
          userId,
          label: theme,
          weight: 0.5,
        })),
      },
    },
  });

  // Link extraction to curated symbol rows so /symbols can aggregate safely.
  await linkDreamSymbols(dream.id, extraction.symbols.map((symbol) => symbol.slug));

  // Embedding powers similarity detection; failures must not block saving.
  try {
    const vector = await embedText(extraction.normalizedText);
    if (vector.length > 0) {
      await prisma.dream.update({
        where: { id: dream.id },
        data: { embedding: vector, embeddingModel: 'ruya-local-hash-v1' },
      });
    }
  } catch {
    /* similarity is a bonus, not a requirement */
  }

  void taxonomy;

  return {
    dream,
    entities: {
      symbols: extraction.symbols.map((symbol) => ({
        slug: symbol.slug,
        rawTerm: symbol.rawTerm,
        canonicalName: symbol.canonicalName,
        category: symbol.category,
        occurrences: symbol.occurrences,
        salience: symbol.salience,
        context: symbol.context,
      })),
      emotions: extraction.emotions,
      themes: extraction.themes,
      people: extraction.people,
      places: extraction.places,
      normalizedText: extraction.normalizedText,
      wordCount: extraction.wordCount,
      title: dream.title,
    },
  };
}

/** Attach curated Symbol rows where the taxonomy knows the slug. */
async function linkDreamSymbols(dreamId: string, slugs: readonly string[]): Promise<void> {
  if (slugs.length === 0) return;

  const symbols = await prisma.symbol.findMany({
    where: { slug: { in: [...slugs] } },
    select: { id: true, slug: true },
  });

  await Promise.all(
    symbols.map((symbol) =>
      prisma.dreamSymbol.updateMany({
        where: { dreamId, slug: symbol.slug },
        data: { symbolId: symbol.id },
      }),
    ),
  );
}

export interface UpdateDreamInput {
  title?: string;
  content?: string;
  notes?: string | null;
  isFavorite?: boolean;
  recurring?: boolean;
  lucid?: boolean;
  nightmare?: boolean;
  dreamDate?: Date;
  sleepQuality?: number | null;
  moodAfterWaking?: string | null;
}

/**
 * Update a dream. Ownership is enforced by `updateMany` with a `userId` filter:
 * a forged id updates zero rows instead of someone else's record.
 */
export async function updateDream(
  userId: string,
  dreamId: string,
  input: UpdateDreamInput,
): Promise<{ updated: boolean }> {
  const data: Prisma.DreamUpdateManyMutationInput = {};

  if (input.title !== undefined) data.title = input.title.slice(0, 120);
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.isFavorite !== undefined) data.isFavorite = input.isFavorite;
  if (input.recurring !== undefined) data.recurring = input.recurring;
  if (input.lucid !== undefined) data.lucid = input.lucid;
  if (input.nightmare !== undefined) data.nightmare = input.nightmare;
  if (input.dreamDate !== undefined) data.dreamDate = input.dreamDate;
  if (input.sleepQuality !== undefined) data.sleepQuality = input.sleepQuality;
  if (input.moodAfterWaking !== undefined) data.moodAfterWaking = input.moodAfterWaking;

  let contentChanged = false;
  if (input.content !== undefined) {
    const text = input.content.trim();
    data.content = text;
    data.wordCount = countWords(text);
    contentChanged = true;

    const extraction = extractDreamEntities(text);
    data.normalizedText = extraction.normalizedText;
  }

  const result = await prisma.dream.updateMany({ where: { id: dreamId, userId }, data });
  if (result.count === 0) return { updated: false };

  if (contentChanged) {
    // Re-extract entities so the stored symbols match the edited text.
    const dream = await prisma.dream.findFirst({
      where: { id: dreamId, userId },
      select: { content: true },
    });

    if (dream) {
      const extraction = extractDreamEntities(dream.content);
      await prisma.$transaction([
        prisma.dreamSymbol.deleteMany({ where: { dreamId, userId } }),
        prisma.dreamEmotion.deleteMany({ where: { dreamId, userId } }),
        prisma.dreamTheme.deleteMany({ where: { dreamId, userId } }),
        prisma.dreamSymbol.createMany({
          data: extraction.symbols.map((symbol) => ({
            dreamId,
            userId,
            rawTerm: symbol.rawTerm,
            canonicalName: symbol.canonicalName,
            slug: symbol.slug,
            category: symbol.category,
            occurrences: symbol.occurrences,
            salience: symbol.salience,
            context: symbol.context,
          })),
        }),
        prisma.dreamEmotion.createMany({
          data: extraction.emotions.map((emotion) => ({
            dreamId,
            userId,
            label: emotion.label,
            intensity: emotion.intensity,
            valence: emotion.valence,
          })),
        }),
      ]);

      await linkDreamSymbols(dreamId, extraction.symbols.map((symbol) => symbol.slug));
    }
  }

  return { updated: true };
}

export async function deleteDream(userId: string, dreamId: string): Promise<boolean> {
  const result = await prisma.dream.deleteMany({ where: { id: dreamId, userId } });
  return result.count > 0;
}

export async function deleteInterpretations(userId: string, dreamId: string): Promise<number> {
  const result = await prisma.dreamInterpretation.deleteMany({ where: { dreamId, userId } });
  return result.count;
}

export async function duplicateDream(userId: string, dreamId: string): Promise<string | null> {
  const original = await prisma.dream.findFirst({
    where: { id: dreamId, userId },
    select: { title: true, content: true, dreamDate: true, defaultStyle: true, source: true, language: true },
  });

  if (!original) return null;

  const { dream } = await createDreamWithEntities(userId, {
    title: `${original.title} (copy)`.slice(0, 120),
    content: original.content,
    dreamDate: new Date(),
    style: original.defaultStyle,
    source: original.source,
    language: original.language,
  });

  return dream.id;
}

export interface DreamStats {
  total: number;
  interpreted: number;
  favorites: number;
  recurring: number;
  lucid: number;
  nightmares: number;
  averageWordCount: number;
  currentStreak: number;
  longestStreak: number;
  dreamsThisMonth: number;
}

export async function getDreamStats(userId: string): Promise<DreamStats> {
  const [aggregate, interpreted, favorites, recurring, lucid, nightmares, dates] =
    await Promise.all([
      prisma.dream.aggregate({
        where: { userId, isDraft: false },
        _count: { _all: true },
        _avg: { wordCount: true },
      }),
      prisma.dream.count({ where: { userId, isDraft: false, interpretations: { some: { status: 'READY' } } } }),
      prisma.dream.count({ where: { userId, isFavorite: true, isDraft: false } }),
      prisma.dream.count({ where: { userId, recurring: true, isDraft: false } }),
      prisma.dream.count({ where: { userId, lucid: true, isDraft: false } }),
      prisma.dream.count({ where: { userId, nightmare: true, isDraft: false } }),
      prisma.dream.findMany({
        where: { userId, isDraft: false },
        select: { dreamDate: true },
        orderBy: { dreamDate: 'desc' },
        take: 400,
      }),
    ]);

  const dayKeys = Array.from(new Set(dates.map((entry) => toDayKey(entry.dreamDate)))).sort(
    (a, b) => (a < b ? 1 : -1),
  );

  const { current, longest } = computeStreaks(dayKeys);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  return {
    total: aggregate._count._all,
    interpreted,
    favorites,
    recurring,
    lucid,
    nightmares,
    averageWordCount: Math.round(aggregate._avg.wordCount ?? 0),
    currentStreak: current,
    longestStreak: longest,
    dreamsThisMonth: dates.filter((entry) => entry.dreamDate >= monthStart).length,
  };
}

function computeStreaks(sortedDayKeysDescending: readonly string[]): {
  current: number;
  longest: number;
} {
  if (sortedDayKeysDescending.length === 0) return { current: 0, longest: 0 };

  const days = new Set(sortedDayKeysDescending);
  const today = startOfDay(new Date());

  let current = 0;
  let cursor = today;
  // A streak survives if the most recent dream was today or yesterday.
  if (!days.has(toDayKey(cursor))) {
    const yesterday = addDays(today, -1);
    if (!days.has(toDayKey(yesterday))) {
      current = 0;
    } else {
      cursor = yesterday;
      while (days.has(toDayKey(cursor))) {
        current += 1;
        cursor = addDays(cursor, -1);
      }
    }
  } else {
    while (days.has(toDayKey(cursor))) {
      current += 1;
      cursor = addDays(cursor, -1);
    }
  }

  const sortedAscending = [...sortedDayKeysDescending].sort();
  let longest = 1;
  let run = 1;

  for (let index = 1; index < sortedAscending.length; index += 1) {
    const previous = sortedAscending[index - 1];
    const currentKey = sortedAscending[index];
    if (!previous || !currentKey) continue;

    const previousDate = new Date(`${previous}T00:00:00`);
    const expected = toDayKey(addDays(previousDate, 1));

    if (currentKey === expected) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  return { current, longest: Math.max(longest, current) };
}

export interface RelatedDream {
  dreamId: string;
  similarity: number;
  relationType: 'SIMILAR' | 'RECURRING' | 'THEMATIC' | 'SEQUEL';
  rationale: string | null;
  card: DreamCard;
}

/**
 * Compare a new dream against the dreamer's history using embeddings and store
 * the relationships that pass the threshold.
 *
 * The classification is a *similarity observation*, never a claim about cause —
 * the UI labels it as such.
 */
export async function detectAndStoreRelations(
  userId: string,
  dreamId: string,
  options: { threshold?: number; limit?: number } = {},
): Promise<RelatedDream[]> {
  const threshold = options.threshold ?? 0.42;
  const limit = options.limit ?? 5;

  const source = await prisma.dream.findFirst({
    where: { id: dreamId, userId },
    select: { id: true, embedding: true, dreamDate: true, symbols: { select: { slug: true } } },
  });

  if (!source || source.embedding.length === 0) return [];

  const history = await prisma.dream.findMany({
    where: { userId, id: { not: dreamId }, isDraft: false },
    select: {
      id: true,
      embedding: true,
      dreamDate: true,
      symbols: { select: { slug: true } },
    },
    orderBy: { dreamDate: 'desc' },
    take: 300,
  });

  const sourceSymbols = new Set(source.symbols.map((symbol) => symbol.slug));

  const scored = history
    .filter((candidate) => candidate.embedding.length > 0)
    .map((candidate) => {
      const vectorScore = cosineSimilarity(source.embedding, candidate.embedding);
      const candidateSymbols = candidate.symbols.map((symbol) => symbol.slug);
      const overlap =
        sourceSymbols.size === 0
          ? 0
          : candidateSymbols.filter((slug) => sourceSymbols.has(slug)).length /
            Math.min(sourceSymbols.size, 5);

      return {
        id: candidate.id,
        similarity: Math.max(0, 0.7 * vectorScore + 0.3 * overlap),
        sharedSymbols: candidateSymbols.filter((slug) => sourceSymbols.has(slug)),
        dreamDate: candidate.dreamDate,
      };
    })
    .filter((candidate) => candidate.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);

  if (scored.length === 0) return [];

  const results: RelatedDream[] = [];

  for (const candidate of scored) {
    const relationType = pickRelationType(candidate.similarity, candidate.sharedSymbols.length);

    await prisma.dreamRelation.upsert({
      where: { dreamAId_dreamBId: { dreamAId: dreamId, dreamBId: candidate.id } },
      create: {
        userId,
        dreamAId: dreamId,
        dreamBId: candidate.id,
        similarity: candidate.similarity,
        relationType,
        rationale: candidate.sharedSymbols.length
          ? `Shares ${candidate.sharedSymbols.slice(0, 3).join(', ')}`
          : 'Similar imagery and emotional register',
      },
      update: {
        similarity: candidate.similarity,
        relationType,
        generatedAt: new Date(),
      },
    });

    const card = await prisma.dream.findFirst({
      where: { id: candidate.id, userId },
      select: DREAM_CARD_SELECT,
    });

    if (card) {
      results.push({
        dreamId: candidate.id,
        similarity: Math.round(candidate.similarity * 1000) / 1000,
        relationType,
        rationale: candidate.sharedSymbols.length
          ? `Shares ${candidate.sharedSymbols.slice(0, 3).join(', ')}`
          : null,
        card,
      });
    }
  }

  return results;
}

function pickRelationType(
  similarity: number,
  sharedSymbols: number,
): 'SIMILAR' | 'RECURRING' | 'THEMATIC' | 'SEQUEL' {
  if (similarity > 0.7 && sharedSymbols >= 2) return 'RECURRING';
  if (sharedSymbols >= 3) return 'THEMATIC';
  if (similarity > 0.6) return 'SIMILAR';
  return 'SEQUEL';
}

/** Remove stored embeddings — the "clear AI memory" privacy control. */
export async function clearDreamMemory(userId: string): Promise<number> {
  const [dreams, relations] = await prisma.$transaction([
    prisma.dream.updateMany({
      where: { userId },
      data: { embedding: [], embeddingModel: null },
    }),
    prisma.dreamRelation.deleteMany({ where: { userId } }),
  ]);

  return dreams.count + relations.count;
}

export interface DreamExportRecord {
  id: string;
  title: string;
  content: string;
  notes: string | null;
  dreamDate: string;
  createdAt: string;
  symbols: string[];
  emotions: Array<{ label: string; intensity: number }>;
  themes: string[];
  interpretations: Array<{
    style: string;
    title: string;
    summary: string;
    overall: string;
    psychological: string | null;
    traditional: string | null;
    jungian: string | null;
    symbolic: string | null;
    reflectionQuestions: string[];
    createdAt: string;
  }>;
}

/** Full account export for the data-portability control. */
export async function exportUserDreams(userId: string): Promise<DreamExportRecord[]> {
  const dreams = await prisma.dream.findMany({
    where: { userId },
    include: {
      symbols: { select: { canonicalName: true } },
      emotions: { select: { label: true, intensity: true } },
      themes: { select: { label: true } },
      interpretations: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { dreamDate: 'desc' },
  });

  return dreams.map((dream) => ({
    id: dream.id,
    title: dream.title,
    content: dream.content,
    notes: dream.notes,
    dreamDate: dream.dreamDate.toISOString(),
    createdAt: dream.createdAt.toISOString(),
    symbols: dream.symbols.map((symbol) => symbol.canonicalName),
    emotions: dream.emotions.map((emotion) => ({
      label: emotion.label,
      intensity: emotion.intensity,
    })),
    themes: dream.themes.map((theme) => theme.label),
    interpretations: dream.interpretations.map((interpretation) => ({
      style: interpretation.style,
      title: interpretation.title,
      summary: interpretation.summary,
      overall: interpretation.overall,
      psychological: interpretation.psychological,
      traditional: interpretation.traditional,
      jungian: interpretation.jungian,
      symbolic: interpretation.symbolic,
      reflectionQuestions: interpretation.reflectionQuestions,
      createdAt: interpretation.createdAt.toISOString(),
    })),
  }));
}
