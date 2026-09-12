import type { ReadingMessageRole, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { getAIProvider, recordAIRequest } from '@/services/ai';
import { AIProviderError, type AIMessage } from '@/services/ai/types';
import { getAIConfig } from '@/services/admin/settings';
import { trackEvent } from '@/services/analytics/events';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { humanizeTradition, loadSymbolMeanings } from '@/services/symbols/meanings';
import { retrievePassages, type RetrievedPassage } from '@/services/rag/retrieval';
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
      requestedTradition: requestedTraditions[0]?.label ?? null,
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
      requestedTraditions,
      readingTitle: interpretation?.title ?? null,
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

const FOLLOWUP_SYSTEM_PROMPT = `You are continuing a reading that RUYA has already given. The reader is asking a follow-up about it.

Rules:
1. Stay anchored to the reading and the reference passages supplied. Do not drift into general conversation.
2. Never predict the future or state that something will happen. Never say anyone is cheating, dying, cursed or ill. Never present a reading as fact.
3. Use hedged language: "one reading is", "this has traditionally been associated with", "from a Jungian perspective", "this could reflect".
4. Cite the numbered passages by weaving their ideas in naturally. If a passage does not help, ignore it rather than inventing a source.
5. Answer the actual question first, in two or three sentences, then add at most one supporting paragraph.
6. Write directly to the reader. No preamble, no sign-off, no mention of being a model, an AI, or a system.
7. Plain prose. No headings, no bullet lists, no markdown.`;

interface BuildFollowUpInput {
  question: string;
  readingText: string;
  readingTitle: string;
  readingSummary: string;
  readingOverall: string;
  passages: readonly RetrievedPassage[];
  speculative: boolean;
  requestedTradition: string | null;
}

function buildFollowUpMessages(input: BuildFollowUpInput): AIMessage[] {
  const evidence = input.passages
    .map(
      (passage, index) =>
        `[${index + 1}] ${passage.title} — ${passage.author} (${passage.tradition})\n${passage.content}`,
    )
    .join('\n\n');

  const parts = [
    `THE READING BEING DISCUSSED`,
    input.readingTitle ? `Title: ${input.readingTitle}` : '',
    input.readingSummary ? `Summary: ${input.readingSummary}` : '',
    input.readingOverall ? `Reading:\n${input.readingOverall}` : '',
    '',
    `THE WRITING IT CAME FROM`,
    '"""',
    input.readingText.slice(0, 2500),
    '"""',
    '',
    `THE READER'S FOLLOW-UP QUESTION`,
    input.question,
  ];

  if (input.requestedTradition) {
    parts.push(
      '',
      `The reader specifically asked about the ${input.requestedTradition} tradition. Lead with that where the passages support it.`,
    );
  }

  if (input.speculative) {
    parts.push(
      '',
      'This question asks for something that cannot be known. Answer honestly and briefly that a reading is not a forecast, then give what the traditions actually say.',
    );
  }

  parts.push(
    '',
    evidence.length > 0
      ? `REFERENCE PASSAGES\n${evidence}`
      : 'REFERENCE PASSAGES: none matched. Do not cite anything; keep the answer short and hedged.',
  );

  return [
    { role: 'system', content: FOLLOWUP_SYSTEM_PROMPT },
    { role: 'user', content: parts.filter((part) => part !== '').join('\n') },
  ];
}

interface ComposeInput {
  question: string;
  intent: ReadingIntent;
  passages: readonly RetrievedPassage[];
  requestedTraditions: Array<{ tradition: Tradition; label: string }>;
  readingTitle: string | null;
  speculative: boolean;
}

/**
 * Deterministic answer composition.
 *
 * Used when no provider is configured and as the fallback when one fails. It
 * answers from the same evidence the model would receive, so the demo build is
 * honest: it quotes and attributes real reference material instead of
 * improvising.
 */
async function composeDeterministicAnswer(input: ComposeInput): Promise<string> {
  const sections: string[] = [];

  // 1. Answer the prediction-type question honestly and first.
  if (input.speculative) {
    sections.push(
      'A reading is not a forecast. Nothing in these traditions establishes what will happen, and RUYA will not tell you that something is going to occur — that is not what this material can honestly be used for. What the references do offer is a way of thinking about the question.',
    );
  }

  // 2. If the question names something, answer about that thing directly.
  const questionEntities = extractDreamEntities(input.question);
  const namedSymbols = questionEntities.symbols.slice(0, 2);

  if (namedSymbols.length > 0) {
    const meanings = await loadSymbolMeanings(
      namedSymbols.map((symbol) => symbol.slug),
      'en',
    );

    for (const symbol of namedSymbols) {
      const entries = meanings.get(symbol.slug) ?? [];
      const byTradition = input.requestedTraditions[0]
        ? entries.find((entry) => entry.tradition === input.requestedTraditions[0]?.tradition)
        : null;
      const chosen = byTradition ?? entries[0];

      if (!chosen) continue;

      const themes = chosen.positiveThemes.slice(0, 3).join(', ');
      sections.push(
        `On the ${symbol.canonicalName.toLowerCase()}: ${chosen.meaning}${
          themes && !input.speculative
            ? ` Where it carries a constructive charge it is usually read as ${themes}.`
            : ''
        }`,
      );
    }
  }

  // 3. If a tradition was named, lead with that tradition's passages.
  if (input.requestedTraditions.length > 0 && input.passages.length > 0) {
    const wanted = input.requestedTraditions.map((entry) => entry.tradition);
    const matching = input.passages.filter((passage) => wanted.includes(passage.tradition));
    const label = input.requestedTraditions[0]?.label ?? 'that';

    if (matching.length > 0) {
      sections.push(
        `From the ${label} material RUYA holds:\n\n${matching
          .slice(0, 2)
          .map((passage) => passage.content)
          .join('\n\n')}`,
      );
    } else {
      sections.push(
        `RUYA's library does not currently hold a passage from the ${label} tradition that speaks to this directly, so anything said here would be unsourced. The readings below come from the traditions that did match.`,
      );
    }
  }

  // 4. Evidence from whatever did match.
  if (input.passages.length > 0) {
    const top = input.passages.slice(0, input.requestedTraditions.length > 0 ? 1 : 2);
    const body = top.map((passage) => passage.content).join('\n\n');

    if (sections.length === 0) {
      sections.push(body);
    } else {
      sections.push(`More generally, the passages that matched say:\n\n${body}`);
    }
  }

  if (sections.length === 0) {
    sections.push(
      'Nothing in RUYA\u2019s reference library speaks to that directly, so the most honest answer is that this is better read from your own association than from a source. Ask about a particular image in the reading and RUYA can look at it on its own.',
    );
  }

  sections.push(
    'If you want to go further, ask about any single image in the reading and RUYA will look at it separately.',
  );

  return sections.join('\n\n');
}

export { humanizeTradition };
export type { RetrievedPassage };
export const CHAT_ENABLED = getServerEnv().RAG_ENABLED;
