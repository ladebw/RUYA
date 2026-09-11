import type { InsightKind, SymbolCategory } from '@prisma/client';

import { prisma } from '@/db/client';
import { differenceInDays, formatNumber, toDayKey } from '@/lib/utils';

export interface RecurringSymbolInsight {
  slug: string;
  canonicalName: string;
  category: SymbolCategory;
  count: number;
  lastSeen: Date;
  dreamIds: string[];
}

export interface EmotionalPatternInsight {
  label: string;
  count: number;
  averageIntensity: number;
  averageValence: number;
}

export interface ThemeTrendInsight {
  label: string;
  count: number;
  firstSeen: Date;
  lastSeen: Date;
}

export interface FrequencyBucket {
  dayKey: string;
  count: number;
}

export interface CategoryBreakdown {
  category: SymbolCategory;
  count: number;
}

export interface CategoryEmotionCorrelation {
  category: SymbolCategory;
  emotion: string;
  coOccurrences: number;
  categoryDreams: number;
  /** Share of dreams in this category that also carry this emotion. */
  share: number;
}

/**
 * Recurring symbols over a window.
 *
 * Counts come straight from the dreamer's own entries and are never adjusted.
 */
export async function getRecurringSymbols(
  userId: string,
  days = 90,
  limit = 12,
): Promise<RecurringSymbolInsight[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const grouped = await prisma.dreamSymbol.groupBy({
    by: ['slug', 'canonicalName', 'category'],
    where: { userId, dream: { isDraft: false, dreamDate: { gte: since } } },
    _count: { _all: true },
    orderBy: { _count: { slug: 'desc' } },
    take: limit,
  });

  const details = await Promise.all(
    grouped.map(async (row) => {
      const dreams = await prisma.dreamSymbol.findMany({
        where: {
          userId,
          slug: row.slug,
          dream: { isDraft: false, dreamDate: { gte: since } },
        },
        select: { dreamId: true, dream: { select: { dreamDate: true } } },
        orderBy: { dream: { dreamDate: 'desc' } },
        take: 60,
      });

      return {
        slug: row.slug,
        canonicalName: row.canonicalName,
        category: row.category,
        count: row._count._all,
        lastSeen: dreams[0]?.dream.dreamDate ?? since,
        dreamIds: Array.from(new Set(dreams.map((entry) => entry.dreamId))),
      } satisfies RecurringSymbolInsight;
    }),
  );

  return details.sort((a, b) => b.count - a.count);
}

export async function getEmotionalPatterns(
  userId: string,
  days = 90,
  limit = 8,
): Promise<EmotionalPatternInsight[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const grouped = await prisma.dreamEmotion.groupBy({
    by: ['label'],
    where: { userId, dream: { isDraft: false, dreamDate: { gte: since } } },
    _count: { _all: true },
    _avg: { intensity: true, valence: true },
    orderBy: { _count: { label: 'desc' } },
    take: limit,
  });

  return grouped.map((row) => ({
    label: row.label,
    count: row._count._all,
    averageIntensity: Math.round((row._avg.intensity ?? 0) * 100) / 100,
    averageValence: Math.round((row._avg.valence ?? 0) * 100) / 100,
  }));
}

export async function getThemeTrends(
  userId: string,
  days = 180,
  limit = 10,
): Promise<ThemeTrendInsight[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const grouped = await prisma.dreamTheme.groupBy({
    by: ['label'],
    where: { userId, dream: { isDraft: false, dreamDate: { gte: since } } },
    _count: { _all: true },
    orderBy: { _count: { label: 'desc' } },
    take: limit,
  });

  return Promise.all(
    grouped.map(async (row) => {
      const [first, last] = await Promise.all([
        prisma.dreamTheme.findFirst({
          where: { userId, label: row.label, dream: { isDraft: false } },
          select: { dream: { select: { dreamDate: true } } },
          orderBy: { dream: { dreamDate: 'asc' } },
        }),
        prisma.dreamTheme.findFirst({
          where: { userId, label: row.label, dream: { isDraft: false } },
          select: { dream: { select: { dreamDate: true } } },
          orderBy: { dream: { dreamDate: 'desc' } },
        }),
      ]);

      return {
        label: row.label,
        count: row._count._all,
        firstSeen: first?.dream.dreamDate ?? since,
        lastSeen: last?.dream.dreamDate ?? since,
      } satisfies ThemeTrendInsight;
    }),
  );
}

export interface RecurringEntityInsight {
  label: string;
  count: number;
}

/**
 * People and places are stored as free text on the interpretation; recurring
 * names are counted from there. Only the owner's rows are ever read.
 */
export async function getRecurringEntities(
  userId: string,
  kind: 'people' | 'places',
  days = 180,
  limit = 8,
): Promise<RecurringEntityInsight[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const interpretations = await prisma.dreamInterpretation.findMany({
    where: { userId, dream: { isDraft: false, dreamDate: { gte: since } } },
    select: { detectedPeople: true, detectedPlaces: true },
    take: 500,
  });

  const counts = new Map<string, number>();
  for (const interpretation of interpretations) {
    const values = kind === 'people' ? interpretation.detectedPeople : interpretation.detectedPlaces;
    for (const raw of values) {
      const label = raw.trim().toLowerCase();
      if (label.length === 0) continue;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function getDreamFrequency(userId: string, days = 90): Promise<FrequencyBucket[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const dreams = await prisma.dream.findMany({
    where: { userId, isDraft: false, dreamDate: { gte: since } },
    select: { dreamDate: true },
  });

  const counts = new Map<string, number>();
  for (const dream of dreams) {
    const key = toDayKey(dream.dreamDate);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([dayKey, count]) => ({ dayKey, count }))
    .sort((a, b) => (a.dayKey < b.dayKey ? -1 : 1));
}

export async function getCategoryBreakdown(userId: string, days = 180): Promise<CategoryBreakdown[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const grouped = await prisma.dreamSymbol.groupBy({
    by: ['category'],
    where: { userId, dream: { isDraft: false, dreamDate: { gte: since } } },
    _count: { _all: true },
    orderBy: { _count: { category: 'desc' } },
  });

  return grouped.map((row) => ({ category: row.category, count: row._count._all }));
}

/**
 * Correlations between a symbol category and an emotion, observed in the
 * dreamer's own journal.
 *
 * This is explicitly a co-occurrence count, not a causal claim, and the UI
 * labels it as such.
 */
export async function getCategoryEmotionCorrelations(
  userId: string,
  days = 180,
  minDreams = 3,
  limit = 5,
): Promise<CategoryEmotionCorrelation[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const dreams = await prisma.dream.findMany({
    where: { userId, isDraft: false, dreamDate: { gte: since } },
    select: {
      id: true,
      symbols: { select: { category: true } },
      emotions: { select: { label: true } },
    },
    take: 500,
  });

  const categoryDreams = new Map<SymbolCategory, Set<string>>();
  const pairCounts = new Map<string, number>();

  for (const dream of dreams) {
    const categories = new Set(dream.symbols.map((symbol) => symbol.category));
    const emotions = new Set(dream.emotions.map((emotion) => emotion.label));

    for (const category of categories) {
      const set = categoryDreams.get(category) ?? new Set<string>();
      set.add(dream.id);
      categoryDreams.set(category, set);

      for (const emotion of emotions) {
        const key = `${category}|${emotion}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }

  const results: CategoryEmotionCorrelation[] = [];

  for (const [key, coOccurrences] of pairCounts) {
    const [category, emotion] = key.split('|') as [SymbolCategory, string];
    const total = categoryDreams.get(category)?.size ?? 0;
    if (total < minDreams) continue;

    const share = coOccurrences / total;
    if (share < 0.5) continue;

    results.push({
      category,
      emotion,
      coOccurrences,
      categoryDreams: total,
      share: Math.round(share * 100) / 100,
    });
  }

  return results.sort((a, b) => b.share - a.share || b.categoryDreams - a.categoryDreams).slice(0, limit);
}

export interface DreamCalendarDay {
  dayKey: string;
  count: number;
  dreamIds: string[];
  dominantEmotion: string | null;
}

export async function getDreamCalendar(
  userId: string,
  from: Date,
  to: Date,
): Promise<DreamCalendarDay[]> {
  const dreams = await prisma.dream.findMany({
    where: { userId, isDraft: false, dreamDate: { gte: from, lte: to } },
    select: {
      id: true,
      dreamDate: true,
      emotions: { select: { label: true, intensity: true }, orderBy: { intensity: 'desc' }, take: 1 },
    },
    orderBy: { dreamDate: 'asc' },
  });

  const buckets = new Map<string, DreamCalendarDay>();

  for (const dream of dreams) {
    const key = toDayKey(dream.dreamDate);
    const bucket = buckets.get(key) ?? {
      dayKey: key,
      count: 0,
      dreamIds: [],
      dominantEmotion: dream.emotions[0]?.label ?? null,
    };
    bucket.count += 1;
    bucket.dreamIds.push(dream.id);
    buckets.set(key, bucket);
  }

  return Array.from(buckets.values());
}

export interface GeneratedInsight {
  kind: InsightKind;
  title: string;
  body: string;
  data: Record<string, unknown>;
  symbolSlug: string | null;
  score: number;
  isUserDataCorrelation: boolean;
  referenceIds: string[];
}

/**
 * Build the insight set for a dreamer.
 *
 * Nothing is invented: every insight requires a minimum amount of real data,
 * and the caller renders an empty state when there is not enough yet.
 */
export async function buildInsights(userId: string): Promise<GeneratedInsight[]> {
  const insights: GeneratedInsight[] = [];

  const [symbols, emotions, correlations, frequency, stats] = await Promise.all([
    getRecurringSymbols(userId, 90, 8),
    getEmotionalPatterns(userId, 90, 6),
    getCategoryEmotionCorrelations(userId, 180, 3, 4),
    getDreamFrequency(userId, 90),
    getInsightBaseline(userId),
  ]);

  if (stats.totalDreams < 3) return [];

  // --- Recurring symbols ---------------------------------------------------
  for (const symbol of symbols.slice(0, 4)) {
    if (symbol.count < 3) continue;
    insights.push({
      kind: 'RECURRING_SYMBOL',
      title: `${symbol.canonicalName} returned ${symbol.count} times`,
      body: `${symbol.canonicalName} appeared in ${symbol.count} dreams during the last 90 days, most recently ${differenceInDays(new Date(), symbol.lastSeen)} days ago.`,
      data: {
        slug: symbol.slug,
        count: symbol.count,
        window: 'last 90 days',
        dreamIds: symbol.dreamIds.slice(0, 10),
      },
      symbolSlug: symbol.slug,
      score: symbol.count,
      isUserDataCorrelation: true,
      referenceIds: [],
    });
  }

  // --- Emotional patterns --------------------------------------------------
  const dominant = emotions[0];
  if (dominant && dominant.count >= 3) {
    insights.push({
      kind: 'EMOTIONAL_PATTERN',
      title: `${capitalize(dominant.label)} is your most frequent dream emotion`,
      body: `${capitalize(dominant.label)} appears in ${dominant.count} of your dreams from the last 90 days, at an average intensity of ${dominant.averageIntensity.toFixed(2)} out of 1.`,
      data: { emotion: dominant.label, count: dominant.count, window: 'last 90 days' },
      symbolSlug: null,
      score: dominant.count + 1,
      isUserDataCorrelation: true,
      referenceIds: [],
    });
  }

  // --- Category ↔ emotion correlation -------------------------------------
  for (const correlation of correlations.slice(0, 2)) {
    insights.push({
      kind: 'CATEGORY_BREAKDOWN',
      title: `${capitalize(categoryLabel(correlation.category))} dreams and ${correlation.emotion}`,
      body: `${correlation.coOccurrences} of the ${correlation.categoryDreams} dreams in your journal that involve ${categoryLabel(correlation.category)} also carry ${correlation.emotion} — a co-occurrence in your own entries, not a cause.`,
      data: {
        category: correlation.category,
        emotion: correlation.emotion,
        coOccurrences: correlation.coOccurrences,
        categoryDreams: correlation.categoryDreams,
        share: correlation.share,
      },
      symbolSlug: null,
      score: correlation.share * 10,
      isUserDataCorrelation: true,
      referenceIds: [],
    });
  }

  // --- Frequency -----------------------------------------------------------
  if (frequency.length >= 7) {
    const last30 = frequency.filter(
      (bucket) => differenceInDays(new Date(), new Date(`${bucket.dayKey}T00:00:00`)) <= 30,
    );
    const totalLast30 = last30.reduce((sum, bucket) => sum + bucket.count, 0);
    insights.push({
      kind: 'DREAM_FREQUENCY',
      title: `${totalLast30} dreams recorded in the last 30 days`,
      body: `You recorded dreams on ${last30.length} separate ${last30.length === 1 ? 'day' : 'days'} in the last month, averaging ${(totalLast30 / 30).toFixed(2)} dreams per day.`,
      data: { total: totalLast30, activeDays: last30.length, window: 'last 30 days' },
      symbolSlug: null,
      score: totalLast30 / 10,
      isUserDataCorrelation: true,
      referenceIds: [],
    });
  }

  // --- Streak --------------------------------------------------------------
  if (stats.currentStreak >= 3) {
    insights.push({
      kind: 'STREAK',
      title: `${stats.currentStreak}-day recording streak`,
      body: `You have recorded a dream on each of the last ${stats.currentStreak} days. Recall usually improves with consistency.`,
      data: { streak: stats.currentStreak },
      symbolSlug: null,
      score: stats.currentStreak / 5,
      isUserDataCorrelation: true,
      referenceIds: [],
    });
  }

  return insights.sort((a, b) => b.score - a.score).slice(0, 10);
}

async function getInsightBaseline(userId: string): Promise<{
  totalDreams: number;
  currentStreak: number;
}> {
  const dreams = await prisma.dream.findMany({
    where: { userId, isDraft: false },
    select: { dreamDate: true },
    orderBy: { dreamDate: 'desc' },
    take: 200,
  });

  const keys = new Set(dreams.map((dream) => toDayKey(dream.dreamDate)));
  const cursor = new Date();
  let currentStreak = 0;

  // Walk backwards over a bounded window. A single missed day at the very
  // start is tolerated, so a streak still counts when today has no entry yet.
  for (let offset = 0; offset < 400; offset += 1) {
    if (keys.has(toDayKey(cursor))) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }

    if (offset === 0) {
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }

    break;
  }

  return { totalDreams: dreams.length, currentStreak };
}

/** Persist generated insights so dismissals survive. */
export async function refreshInsights(userId: string): Promise<number> {
  const generated = await buildInsights(userId);
  if (generated.length === 0) return 0;

  const existingDismissed = await prisma.insight.findMany({
    where: { userId, dismissedAt: { not: null } },
    select: { kind: true, title: true },
  });
  const dismissedKeys = new Set(existingDismissed.map((row) => `${row.kind}:${row.title}`));

  await prisma.insight.deleteMany({ where: { userId, dismissedAt: null } });

  const toCreate = generated.filter((item) => !dismissedKeys.has(`${item.kind}:${item.title}`));
  if (toCreate.length === 0) return 0;

  await prisma.insight.createMany({
    data: toCreate.map((item) => ({
      userId,
      kind: item.kind,
      title: item.title,
      body: item.body,
      data: item.data as never,
      symbolSlug: item.symbolSlug,
      score: item.score,
      isUserDataCorrelation: item.isUserDataCorrelation,
      referenceIds: item.referenceIds,
      periodStart: new Date(Date.now() - 90 * 86_400_000),
      periodEnd: new Date(),
    })),
  });

  return toCreate.length;
}

export async function getStoredInsights(userId: string) {
  return prisma.insight.findMany({
    where: { userId, dismissedAt: null },
    orderBy: [{ score: 'desc' }, { generatedAt: 'desc' }],
    take: 20,
  });
}

export async function dismissInsight(userId: string, insightId: string): Promise<boolean> {
  const result = await prisma.insight.updateMany({
    where: { id: insightId, userId },
    data: { dismissedAt: new Date() },
  });
  return result.count > 0;
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

const CATEGORY_LABELS: Partial<Record<SymbolCategory, string>> = {
  ANIMALS: 'animal',
  PEOPLE: 'people',
  PLACES: 'place',
  NATURE: 'nature',
  OBJECTS: 'object',
  ACTIONS: 'action',
  COLORS: 'colour',
  NUMBERS: 'number',
  BODY: 'body',
  DEATH: 'death',
  BIRTH: 'birth',
  TRAVEL: 'travel',
  RELATIONSHIPS: 'relationship',
  RELIGION: 'religion',
  WORK: 'work',
  FEAR: 'fear',
  WATER: 'water',
  WEATHER: 'weather',
  BUILDINGS: 'building',
  TRANSPORTATION: 'transport',
  FOOD: 'food',
  CELESTIAL: 'celestial',
  OTHER: 'other',
};

export function categoryLabel(category: SymbolCategory): string {
  return CATEGORY_LABELS[category] ?? category.toLowerCase();
}

export function humanizeCategory(category: SymbolCategory): string {
  const label = CATEGORY_LABELS[category] ?? category.toLowerCase();
  return capitalize(label);
}

export { formatNumber };
