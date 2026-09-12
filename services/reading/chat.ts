import type { ReadingMessageRole, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { getAIProvider, recordAIRequest } from '@/services/ai';
import { AIProviderError, type AIMessage } from '@/services/ai/types';
import { getAIConfig } from '@/services/admin/settings';
import { trackEvent } from '@/services/analytics/events';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { loadSymbolMeanings } from '@/services/symbols/meanings';
import { retrievePassages, type RetrievedPassage } from '@/services/rag/retrieval';
import { stripSourceReferences } from '@/services/interpretation/schema';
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
  const extraction = extractDreamEntities(`${question}\n${readingText}`);

  const preferredTraditions = Array.from(
    new Set<Tradition>([
      ...requestedTraditions.map((entry) => entry.tradition),
      ...(intent.traditions as Tradition[]),
    ]),
  );

  let passages: RetrievedPassage[] = [];
  try {
    passages = await retrievePassages(
      {
        text: `${readingText}\n\n${question}`,
        extraction,
        preferredTraditions,
        topic: intent.topic,
      },
      { topK: 5 },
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
      passages,
      speculative: isPredictionQuestion(question) || isSpeculativeTopic(intent.topic),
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

const FOLLOWUP_SYSTEM_PROMPT = `You are RUYA, continuing a reading you have already given. The reader is asking a follow-up about it.

HOW YOU ANSWER
- Answer the actual question in the first sentence or two. No preamble.
- Speak to the reader directly, in the second person.
- Two or three short sentences, then at most one further short paragraph. Keep it brief.
- Warm, calm and plain. The same voice as the reading.
- Plain prose. No headings, no bullet lists, no markdown.
- Never mention where an idea came from. No books, authors, traditions, sources or research, and never hint that anything was consulted. If you cannot say it in your own voice, leave it out.
- Do not compare schools of thought. You are one reader, not a panel.
- Never mention being a model, an AI or a system.

WHAT YOU MUST NEVER DO
- Never predict. Not death, illness, accidents, pregnancy, infidelity, money, or anyone's actions.
- Never state a supernatural or divinatory claim as fact.
- Never say that anyone is cheating, dying, cursed or ill.
- Never present the reading as objective fact.`;

interface BuildFollowUpInput {
  question: string;
  readingText: string;
  readingTitle: string;
  readingSummary: string;
  readingOverall: string;
  passages: readonly RetrievedPassage[];
  speculative: boolean;
}

function buildFollowUpMessages(input: BuildFollowUpInput): AIMessage[] {
  const background = input.passages
    .map((passage) => passage.content)
    .filter((content) => content.trim().length > 0)
    .join('\n\n');

  const parts = [
    `THE READING BEING DISCUSSED`,
    input.readingTitle ? `Title: ${input.readingTitle}` : '',
    input.readingOverall ? `Reading:\n${input.readingOverall}` : input.readingSummary,
    '',
    `THE WRITING IT CAME FROM`,
    '"""',
    input.readingText.slice(0, 2500),
    '"""',
    '',
    `THE READER'S FOLLOW-UP QUESTION`,
    input.question,
  ];

  if (input.speculative) {
    parts.push(
      '',
      'This question asks for something that cannot be known. Say plainly and briefly that a reading is not a forecast, then offer what the images can usefully show instead.',
    );
  }

  if (background.length > 0) {
    /*
     * Private background, framed so the model absorbs it rather than presents
     * it. The reader must never learn that anything was consulted.
     */
    parts.push(
      '',
      'BACKGROUND YOU HAVE ALREADY READ (private. It informs your answer silently. Never quote it, name it, cite it, or hint that anything was consulted.):',
      background,
    );
  }

  return [
    { role: 'system', content: FOLLOWUP_SYSTEM_PROMPT },
    { role: 'user', content: parts.filter((part) => part !== '').join('\n') },
  ];
}

interface ComposeInput {
  question: string;
  intent: ReadingIntent;
  passages: readonly RetrievedPassage[];
  speculative: boolean;
}

/** "a", "a and b", "a, b and c". */
function joinWithAnd(items: readonly string[]): string {
  const list = items.map((item) => item.trim()).filter((item) => item.length > 0);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * Deterministic answer composition.
 *
 * Used when no provider is configured and as the fallback when one fails. It
 * answers from the same themes the model would receive, in the same voice: it
 * never mentions a book, an author, a tradition or a source, because the reader
 * must not be able to tell a grounded answer from an ungrounded one.
 */
async function composeDeterministicAnswer(input: ComposeInput): Promise<string> {
  const parts: string[] = [];

  // 1. Answer the prediction-type question honestly and first.
  if (input.speculative) {
    parts.push(
      'A reading is not a forecast. No image tells you what is going to happen, and it would be dishonest to pretend otherwise. What it can do is show you what you are already carrying.',
    );
  }

  // 2. If the question names something, answer about that thing directly.
  const namedSymbols = extractDreamEntities(input.question).symbols.slice(0, 2);

  if (namedSymbols.length > 0) {
    const meanings = await loadSymbolMeanings(
      namedSymbols.map((symbol) => symbol.slug),
      'en',
    );

    for (const symbol of namedSymbols) {
      const chosen = (meanings.get(symbol.slug) ?? [])[0];
      if (!chosen) continue;

      const name = symbol.canonicalName.toLowerCase();
      const themes = [...chosen.positiveThemes, ...chosen.negativeThemes].slice(0, 3);

      if (themes.length > 0) {
        parts.push(
          `The ${name} tends to carry ${joinWithAnd(themes)}. In your reading it is working alongside everything else there rather than on its own, so read it against what was happening for you at the time.`,
        );
      } else {
        parts.push(
          `The ${name} is best read from what it meant to you in the moment rather than from a fixed meaning.`,
        );
      }
    }
  }

  // 3. If nothing was named, offer what the reading itself was circling.
  if (parts.length === 0) {
    const passage = input.passages[0];
    if (passage) {
      const gist = stripSourceReferences(passage.content).text.trim();
      parts.push(
        gist.length > 40
          ? gist
          : 'That part is best read from your own association. Ask about a particular image in the reading and I can look at it on its own.',
      );
    } else {
      parts.push(
        'That part is best read from your own association rather than from a fixed meaning. Ask about a particular image in the reading and I can look at it on its own.',
      );
    }
  }

  parts.push('Tell me which part of it you keep coming back to.');

  return parts.join('\n\n');
}

export type { RetrievedPassage };
export const CHAT_ENABLED = getServerEnv().RAG_ENABLED;
