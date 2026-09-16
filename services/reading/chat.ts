import type { ReadingMessageRole, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { getAIProvider, recordAIRequest } from '@/services/ai';
import { AIProviderError } from '@/services/ai/types';
import { getAIConfig } from '@/services/admin/settings';
import { trackEvent } from '@/services/analytics/events';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { loadSymbolMeanings } from '@/services/symbols/meanings';
import { retrievePassages, type RetrievedPassage } from '@/services/rag/retrieval';
import {
  FOLLOWUP_MAX_OUTPUT_TOKENS,
  FOLLOWUP_PASSAGE_COUNT,
  buildFollowUpMessages,
  joinWithAnd,
  mentionedTime,
  selectFollowUpPassages,
} from '@/services/reading/chat-prompt';
import { detectIntent, type ReadingIntent, type ReadingTopic } from '@/services/reading/intent';
import { checkRateLimit } from '@/services/security/rate-limit';
import { isSpeculativeTopic } from '@/services/reading/intent';

/**
 * Follow-up conversation.
 *
 * A conversation always hangs off a reading: its text, its stored
 * interpretation and the references retrieved for it are the starting context.
 * That is what keeps RUYA from drifting into being a general chatbot — it
 * answers *about this reading*, using the same reference library.
 *
 * Routing (which tradition to look in, whether the question is about a symbol
 * or about a tradition) is decided here, never asked of the reader.
 */

export interface ChatCitation {
  title: string;
  author: string;
  tradition: Tradition;
  excerpt: string;
  /** Where in the source the passage was found, for full attribution. */
  chapter?: string | null;
  section?: string | null;
  source?: string | null;
}

export interface FollowUpResult {
  ok: boolean;
  reason?: 'reading_not_found' | 'rate_limited' | 'empty';
  answer?: string;
  topic?: ReadingTopic;
  citations?: ChatCitation[];
  provider?: string;
  model?: string;
}

/** Named traditions a reader might ask for by name. */
const TRADITION_KEYWORDS: Array<{ terms: string[]; tradition: Tradition; label: string }> = [
  {
    tradition: 'CLASSICAL_ARABIC',
    label: 'classical Arabic',
    terms: ['ibn sirin', 'ibn sīrīn', 'sirin', 'ابن سيرين', 'ابن سيرين', 'تفسير الأحلام'],
  },
  {
    tradition: 'ISLAMIC',
    label: 'Islamic',
    terms: ['islamic', 'islam', 'quran', "qur'an", 'hadith', 'إسلام', 'قرآن', 'حديث'],
  },
  { tradition: 'JUNGIAN', label: 'Jungian', terms: ['jung', 'jungian', 'archetype', 'يونغ', 'النموذج الأصلي'] },
  { tradition: 'FREUDIAN', label: 'psychoanalytic', terms: ['freud', 'freudian', 'psychoanal', 'فرويد', 'تحليل نفسي'] },
  { tradition: 'FOLKLORE', label: 'classical', terms: ['artemidorus', 'greek', 'classical greek', 'إغريقي'] },
  { tradition: 'MYTHOLOGY', label: 'mythic', terms: ['myth', 'mythology', 'legend', 'أسطورة', 'ميثولوجيا'] },
  {
    tradition: 'MODERN_PSYCHOLOGY',
    label: 'contemporary psychological',
    terms: ['psychology', 'psychological', 'research', 'study', 'science', 'نفسي', 'علم النفس'],
  },
  { tradition: 'RELIGIOUS', label: 'religious', terms: ['religion', 'religious', 'prayer', 'دين', 'صلاة'] },
  { tradition: 'CULTURAL', label: 'cultural', terms: ['culture', 'cultural', 'folklore', 'تراث', 'ثقافة'] },
];

/** Phrases that ask RUYA to predict, which it must never do. */
const PREDICTION_PHRASES = [
  'will happen', 'will it happen', 'is this a sign', 'does this mean i will',
  'am i going to', 'will i', 'is he', 'is she', 'is he cheating', 'is she cheating',
  'when will', 'should i', 'is it true that',
  'هل سيحدث', 'هل هذه علامة', 'هل سـ', 'متى',
  'va-t-il', 'vais-je', 'est-ce un signe', 'est-ce que je vais',
];

function detectTraditionsInQuestion(question: string): Array<{ tradition: Tradition; label: string }> {
  const haystack = question.toLowerCase();
  const found: Array<{ tradition: Tradition; label: string }> = [];
  for (const entry of TRADITION_KEYWORDS) {
    if (entry.terms.some((term) => haystack.includes(term))) {
      found.push({ tradition: entry.tradition, label: entry.label });
    }
  }
  return found;
}

function isPredictionQuestion(question: string): boolean {
  const haystack = question.toLowerCase();
  return PREDICTION_PHRASES.some((phrase) => haystack.includes(phrase));
}

export interface AskFollowUpInput {
  userId: string;
  readingId: string;
  question: string;
}

/**
 * Answer a follow-up about a reading.
 *
 * With a provider configured this sends the reading plus fresh evidence to the
 * model. Without one it composes the answer from the same evidence
 * deterministically, so the conversation works in the demo build.
 */
export async function askFollowUp(input: AskFollowUpInput): Promise<FollowUpResult> {
  const question = input.question.trim();
  if (question.length === 0) return { ok: false, reason: 'empty' };

  // Ownership is part of the filter: a forged reading id finds nothing.
  const reading = await prisma.dream.findFirst({
    where: { id: input.readingId, userId: input.userId },
    select: {
      id: true,
      content: true,
      normalizedText: true,
      language: true,
      intent: true,
      topics: true,
      interpretations: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          title: true,
          summary: true,
          overall: true,
          symbolReadings: true,
          citations: {
            select: { title: true, author: true, tradition: true, excerpt: true, relevance: true },
            orderBy: { relevance: 'desc' },
            take: 6,
          },
        },
      },
    },
  });

  if (!reading) return { ok: false, reason: 'reading_not_found' };

  const rate = await checkRateLimit({
    key: `chat:${input.userId}`,
    limit: Math.max(20, (await getAIConfig()).rateLimitPerHour * 3),
    windowMs: 60 * 60 * 1000,
  });
  if (!rate.allowed) return { ok: false, reason: 'rate_limited' };

  const interpretation = reading.interpretations[0] ?? null;
  const intent = detectIntent(question);
  const requestedTraditions = detectTraditionsInQuestion(question);

  // --- retrieval for this specific question ---------------------------------
  const readingText = reading.normalizedText || reading.content;
  const questionEntities = extractDreamEntities(question);
  const readingEntities = extractDreamEntities(readingText);

  /*
   * The reader's own message is the query. Feeding the whole reading in as the
   * query — which is what used to happen — let the dream swamp the question, so
   * a follow-up about one detail pulled passages chosen by the reading at large
   * and the answer drifted onto symbols the reader never mentioned.
   *
   * When the message names nothing recognisable, the reading's own symbols are
   * used instead, so the background still has something to anchor to.
   */
  const extraction =
    questionEntities.symbols.length > 0
      ? { ...questionEntities, themes: [...questionEntities.themes, ...readingEntities.themes] }
      : readingEntities;

  const preferredTraditions = Array.from(
    new Set<Tradition>([
      ...requestedTraditions.map((entry) => entry.tradition),
      ...(intent.traditions as Tradition[]),
    ]),
  );

  let passages: RetrievedPassage[] = [];
  try {
    passages = selectFollowUpPassages(
      await retrievePassages(
        {
          text: question,
          extraction,
          preferredTraditions,
          topic: intent.topic,
        },
        { topK: FOLLOWUP_PASSAGE_COUNT },
      ),
      FOLLOWUP_PASSAGE_COUNT,
    );
  } catch {
    passages = [];
  }

  const citations: ChatCitation[] = passages.map((passage) => ({
    title: passage.title,
    author: passage.author,
    tradition: passage.tradition,
    excerpt: passage.content.slice(0, 320),
    chapter: passage.chapter,
    section: passage.section,
    source: passage.source,
  }));

  // --- generate ------------------------------------------------------------
  const provider = getAIProvider();
  let answer: string | null = null;
  let providerName = 'MOCK';
  let modelName = 'ruya-local-followup';

  if (provider) {
    const aiConfig = await getAIConfig();
    const messages = buildFollowUpMessages({
      question,
      readingText: reading.content,
      readingTitle: interpretation?.title ?? '',
      readingSummary: interpretation?.summary ?? '',
      readingOverall: interpretation?.overall ?? '',
      passages,
      speculative: isPredictionQuestion(question) || isSpeculativeTopic(intent.topic),
    });

    try {
      const completion = await provider.complete({
        messages,
        model: aiConfig.model || provider.defaultModel,
        temperature: aiConfig.temperature,
        // Chat is a conversation, not an essay: its own small budget, kept
        // separate from the full reading's much larger one.
        maxOutputTokens: FOLLOWUP_MAX_OUTPUT_TOKENS,
      });

      answer = completion.text.trim();
      providerName = completion.provider;
      modelName = completion.model;

      await recordAIRequest({
        userId: input.userId,
        dreamId: reading.id,
        provider: completion.provider,
        model: completion.model,
        operation: 'followup',
        usage: completion.usage,
        latencyMs: completion.latencyMs,
        status: 'SUCCESS',
        rates: provider.rates(completion.model),
      });
    } catch (error) {
      await recordAIRequest({
        userId: input.userId,
        dreamId: reading.id,
        provider: provider.name,
        model: aiConfig.model || provider.defaultModel,
        operation: 'followup',
        status: error instanceof AIProviderError && error.status === 429 ? 'RATE_LIMITED' : 'ERROR',
        error: error instanceof Error ? error.message : 'unknown',
      });
      answer = null;
    }
  }

  if (!answer) {
    answer = await composeDeterministicAnswer({
      question,
      intent,
      speculative: isPredictionQuestion(question) || isSpeculativeTopic(intent.topic),
      /*
       * The fallback gets the reading's own headings so it can stay on the
       * reader's subject instead of replying generically. It never gets the
       * retrieved passages: those are evidence for a model to synthesise, and
       * handing them to a template is what produced dictionary dumps.
       */
      focus: readingFocus(interpretation?.symbolReadings, 2),
    });
  }

  // --- persist -------------------------------------------------------------
  // Explicit, distinct timestamps: both rows would otherwise receive the same
  // `now()` inside a transaction, and the conversation could come back out of
  // order.
  const askedAt = new Date();
  const answeredAt = new Date(askedAt.getTime() + 1);

  await prisma.$transaction([
    prisma.readingMessage.create({
      data: {
        userId: input.userId,
        dreamId: reading.id,
        role: 'USER' as ReadingMessageRole,
        content: question,
        topics: [intent.topic, ...intent.secondary],
        createdAt: askedAt,
      },
    }),
    prisma.readingMessage.create({
      data: {
        userId: input.userId,
        dreamId: reading.id,
        role: 'RUYA' as ReadingMessageRole,
        content: answer,
        topics: [intent.topic],
        citations: citations as never,
        provider: providerName,
        model: modelName,
        createdAt: answeredAt,
      },
    }),
  ]);

  await trackEvent('insight_opened', {
    userId: input.userId,
    props: { surface: 'reading_chat', topic: intent.topic, passages: passages.length },
  });

  return {
    ok: true,
    answer,
    topic: intent.topic,
    citations,
    provider: providerName,
    model: modelName,
  };
}

export async function getConversation(userId: string, readingId: string) {
  return prisma.readingMessage.findMany({
    where: { dreamId: readingId, userId },
    // `id` is the tie-breaker so an exchange can never come back reversed.
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      role: true,
      content: true,
      citations: true,
      topics: true,
      createdAt: true,
    },
    take: 200,
  });
}

export async function clearConversation(userId: string, readingId: string): Promise<number> {
  const result = await prisma.readingMessage.deleteMany({
    where: { dreamId: readingId, userId },
  });
  return result.count;
}

// ---------------------------------------------------------------------------
// Prompt + deterministic composer
// ---------------------------------------------------------------------------

/**
 * The headings a reading singled out, read defensively.
 *
 * `symbolReadings` is a JSON column, so this narrows rather than trusts it — a
 * shape written by an older version must not be able to break a reply.
 */
function readingFocus(raw: unknown, limit: number): string[] {
  if (!Array.isArray(raw)) return [];

  const labels: string[] = [];
  for (const entry of raw) {
    if (entry && typeof entry === 'object' && 'name' in entry) {
      const name = (entry as { name?: unknown }).name;
      if (typeof name === 'string' && name.trim().length > 0) labels.push(name.trim());
    }
    if (labels.length >= limit) break;
  }
  return labels;
}

interface ComposeInput {
  question: string;
  intent: ReadingIntent;
  speculative: boolean;
  /** What the reading itself singled out, so the fallback stays on subject. */
  focus: string[];
}

/**
 * Deterministic answer composition.
 *
 * Used when no provider is configured and as the fallback when one fails. It
 * answers in the same voice and at the same length as the model would: one or
 * two short sentences.
 *
 * It deliberately has no access to the retrieved passages. An earlier version
 * reached for the first passage whenever the question named nothing it could
 * recognise, and printed it — and because the corpus stores dream dictionaries
 * as long alphabetical runs, a question about waking at 2am came back as
 * entries for nets, nettles, New Year and niece. Retrieved text is evidence for
 * a model to synthesise, never an answer to hand to a reader.
 */
async function composeDeterministicAnswer(input: ComposeInput): Promise<string> {
  if (input.speculative) {
    return 'A reading is not a forecast, so I cannot tell you what will happen. What it can show you is what you are already carrying.';
  }

  // A time the reader raised is the most concrete thing to meet them on, and it
  // is theirs — nothing here is invented.
  const time = mentionedTime(input.question);
  if (time) {
    return `Waking around ${time} can leave a dream feeling unusually vivid or emotionally charged, though the hour itself does not give it a fixed meaning. What you felt on waking matters more than the clock.`;
  }

  const named = extractDreamEntities(input.question).symbols.slice(0, 1);
  if (named.length > 0) {
    const symbol = named[0];
    const meanings = symbol
      ? await loadSymbolMeanings([symbol.slug], 'en')
      : new Map<string, Array<{ positiveThemes: string[]; negativeThemes: string[] }>>();
    const chosen = symbol ? (meanings.get(symbol.slug) ?? [])[0] : undefined;
    const name = symbol?.canonicalName.toLowerCase() ?? '';

    const themes = chosen
      ? [...chosen.positiveThemes, ...chosen.negativeThemes].slice(0, 2)
      : [];

    if (themes.length > 0) {
      return `The ${name} tends to carry ${joinWithAnd(themes)}. In your reading it works alongside everything else there, so read it against what was happening for you at the time.`;
    }

    return `The ${name} is best read from what it meant to you in the moment rather than from a fixed meaning.`;
  }

  // Nothing concrete in the message: stay short, be honest, and hand the turn
  // back — pointing at what the reading actually singled out, so the reader has
  // somewhere to go rather than a generic brush-off.
  const anchor = input.focus[0];
  if (anchor && /more|explain|why|how|detail|go on/i.test(input.question)) {
    return `Your reading kept returning to ${anchor.toLowerCase()}, and that is where the detail is worth pulling apart. Say what you noticed about it and I will look at that specifically.`;
  }

  if (anchor) {
    return `That is best read from what it meant to you in the moment rather than from a fixed meaning. Your reading put its weight on ${anchor.toLowerCase()} — is that what you mean?`;
  }

  return 'That part is best read from what it meant to you in the moment rather than from a fixed meaning. Which image in the reading is it about?';
}

export type { RetrievedPassage };
export const CHAT_ENABLED = getServerEnv().RAG_ENABLED;
