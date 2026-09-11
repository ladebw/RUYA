import type { InterpretationStyle, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { trackEvent } from '@/services/analytics/events';
import { createDreamWithEntities, DREAM_CARD_SELECT } from '@/services/dreams/service';
import { getLatestInterpretation, interpretDream } from '@/services/interpretation/service';
import { refreshInsights } from '@/services/insights/service';
import { detectIntent, type ReadingIntent, type ReadingTopic } from '@/services/reading/intent';
import { incrementUsage } from '@/services/usage/service';
import type { RelatedDream } from '@/services/dreams/service';

/**
 * The reading pipeline.
 *
 * This is the single entry point for the simplified product: the reader writes
 * whatever they want, RUYA works out what kind of reading it is, and the
 * existing (unchanged) interpretation pipeline does the rest. No category is
 * ever asked for.
 *
 * Everything here is orchestration — extraction, retrieval, generation,
 * validation, citation and safety all live in the services they already lived
 * in, and are reused as-is.
 */

export interface CreateReadingInput {
  userId: string;
  text: string;
  tier: 'FREE' | 'PLUS';
  role?: 'USER' | 'ADMIN';
  /** Pre-computed intent, when the client already ran detection for the ceremony. */
  intent?: ReadingIntent;
}

export type CreateReadingFailure =
  | 'limit_reached'
  | 'rate_limited'
  | 'maintenance'
  | 'generation_failed'
  | 'dream_not_found';

export interface CreateReadingResult {
  ok: boolean;
  readingId?: string;
  intent: ReadingIntent;
  failure?: CreateReadingFailure;
  related?: RelatedDream[];
}

/**
 * Turn a piece of writing into a reading.
 *
 * The interpretation *style* is derived from the detected topic rather than
 * chosen by the reader — that is the whole point of removing the selector.
 * `interpretDream` itself is untouched and still accepts an explicit style, so
 * every existing test and call site keeps working.
 */
export async function createReading(input: CreateReadingInput): Promise<CreateReadingResult> {
  const intent = input.intent ?? detectIntent(input.text);

  const { dream } = await createDreamWithEntities(input.userId, {
    content: input.text,
    style: intent.style,
    source: 'TEXT',
    intent: intent.topic,
    topics: [intent.topic, ...intent.secondary],
    // No title from the reader any more; the pipeline names the reading.
    title: '',
  });

  await incrementUsage(input.userId, 'DREAM_CREATED');

  await trackEvent('dream_created', {
    userId: input.userId,
    props: { topic: intent.topic, confidence: intent.confidence, source: 'reading' },
  });

  const result = await interpretDream({
    userId: input.userId,
    dreamId: dream.id,
    style: intent.style as InterpretationStyle,
    tier: input.tier,
    role: input.role,
    source: 'TEXT',
    // Ground the retrieval in the detected topic instead of a chosen style.
    preferredTraditions: intent.traditions as Tradition[],
  });

  try {
    await refreshInsights(input.userId);
  } catch {
    /* derived data — never fail the reading for it */
  }

  if (!result.ok) {
    return { ok: true, readingId: dream.id, intent, failure: result.reason };
  }

  return { ok: true, readingId: dream.id, intent, related: result.related };
}

/** A reading as the History list needs it. */
export const READING_LIST_SELECT = {
  ...DREAM_CARD_SELECT,
  intent: true,
  topics: true,
} as const;

export interface ReadingListFilters {
  page?: number;
  pageSize?: number;
  /** Narrow by detected topic — internal filtering, not a user-facing mode picker. */
  topic?: ReadingTopic | null;
}

export async function listReadings(userId: string, filters: ReadingListFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(40, Math.max(1, filters.pageSize ?? 20));

  const where = {
    userId,
    isDraft: false,
    ...(filters.topic ? { topics: { has: filters.topic } } : {}),
  };

  const [readings, total] = await Promise.all([
    prisma.dream.findMany({
      where,
      select: READING_LIST_SELECT,
      orderBy: { dreamDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.dream.count({ where }),
  ]);

  return { readings, total, page, pageSize };
}

/**
 * What the reading card renders.
 *
 * Deliberately narrow. The card is passed through a client boundary (the
 * "Chat about this" toggle), so anything on this object is serialised into the
 * page payload. Confidence, grounding score, provider and model are internal
 * and must never travel that far — the reader asked for a reading, not for how
 * it was produced.
 */
export interface ReadingCardData {
  title: string;
  summary: string | null;
  overall: string;
  keyDetails: Array<{ name: string; meaning: string; traditions: string[] }>;
  sources: Array<{ title: string; author: string; tradition: Tradition }>;
}

export interface ReadingDetail {
  id: string;
  text: string;
  createdAt: Date;
  intent: ReadingTopic;
  topics: ReadingTopic[];
  hasInterpretation: boolean;
  card: ReadingCardData;
}

/**
 * Everything the reading card needs, in one ownership-checked query path.
 */
export async function getReading(userId: string, readingId: string): Promise<ReadingDetail | null> {
  // `userId` is part of the filter, so a forged id returns nothing.
  const reading = await prisma.dream.findFirst({
    where: { id: readingId, userId },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      dreamDate: true,
      intent: true,
      topics: true,
    },
  });

  if (!reading) return null;

  const interpretation = await getLatestInterpretation(userId, reading.id);

  const detectedTopic = (reading.intent ?? reading.topics[0] ?? 'dream') as ReadingTopic;

  // Only surface a symbol when the reading actually said something about it.
  const keyDetails = (interpretation?.symbolReadings ?? [])
    .filter((entry) => entry.meaning.trim().length > 0)
    .slice(0, 4)
    .map((entry) => ({
      name: entry.name,
      meaning: entry.meaning,
      traditions: entry.traditions,
    }));

  const seen = new Set<string>();
  const sources = (interpretation?.citations ?? [])
    .filter((citation) => {
      if (seen.has(citation.documentId)) return false;
      seen.add(citation.documentId);
      return true;
    })
    .slice(0, 5)
    .map((citation) => ({
      title: citation.title,
      author: citation.author,
      tradition: citation.tradition,
    }));

  return {
    id: reading.id,
    text: reading.content,
    createdAt: reading.dreamDate ?? reading.createdAt,
    intent: detectedTopic,
    topics: (reading.topics.length > 0 ? reading.topics : [detectedTopic]) as ReadingTopic[],
    hasInterpretation: Boolean(interpretation),
    card: {
      title: interpretation?.title ?? reading.title,
      summary: interpretation?.summary ?? null,
      overall: interpretation?.overall ?? '',
      keyDetails,
      sources,
    },
  };
}

/**
 * Recent readings for the Home screen.
 * Returns an empty array rather than inventing content when there is none.
 */
export async function getRecentReadings(userId: string, take = 3) {
  return prisma.dream.findMany({
    where: { userId, isDraft: false },
    select: READING_LIST_SELECT,
    orderBy: { dreamDate: 'desc' },
    take,
  });
}

export async function deleteReading(userId: string, readingId: string): Promise<boolean> {
  const result = await prisma.dream.deleteMany({ where: { id: readingId, userId } });
  return result.count > 0;
}

export { detectIntent };
export type { ReadingIntent, ReadingTopic };
