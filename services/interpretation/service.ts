import type { InterpretationStyle, Prisma, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { checkRateLimit } from '@/services/security/rate-limit';
import { getAIProvider, recordAIRequest } from '@/services/ai';
import { AIProviderError } from '@/services/ai/types';
import { getAIConfig, getSetting } from '@/services/admin/settings';
import { trackEvent } from '@/services/analytics/events';
import { detectAndStoreRelations, type RelatedDream } from '@/services/dreams/service';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { loadSymbolMeanings } from '@/services/symbols/meanings';
import { retrievePassages, STYLE_TRADITION_BIAS, type RetrievedPassage } from '@/services/rag/retrieval';
import {
  buildInterpretationMessages,
  PROMPT_VERSION,
} from '@/services/interpretation/prompt';
import { synthesizeInterpretation } from '@/services/interpretation/heuristic';
import {
  InterpretationValidationError,
  parseInterpretationResponse,
  softenInterpretation,
  type InterpretationOutput,
} from '@/services/interpretation/schema';
import { assessDreamSafety, type SafetyAssessment } from '@/services/safety/detection';
import { checkInterpretationQuota, incrementUsage } from '@/services/usage/service';

export type InterpretFailureReason =
  | 'dream_not_found'
  | 'limit_reached'
  | 'rate_limited'
  | 'maintenance'
  | 'generation_failed';

export interface InterpretDreamResult {
  ok: boolean;
  reason?: InterpretFailureReason;
  interpretationId?: string;
  output?: InterpretationOutput;
  related?: RelatedDream[];
  safety?: SafetyAssessment;
  /** Which path produced the reading — surfaced in the admin AI dashboard. */
  generatedBy?: 'model' | 'local';
  provider?: string;
  model?: string;
  grounding?: { passages: number; citations: number };
  quota?: { used: number; limit: number; remaining: number };
}

export interface InterpretDreamInput {
  userId: string;
  dreamId: string;
  style: InterpretationStyle;
  tier: 'FREE' | 'PLUS';
  role?: 'USER' | 'ADMIN';
  source?: 'TEXT' | 'VOICE' | 'IMAGE';
  /**
   * Traditions to favour during retrieval, on top of the style's own bias.
   * The simplified reading pipeline routes by detected topic through this,
   * without changing how a style itself is interpreted.
   */
  preferredTraditions?: Tradition[];
}

/**
 * RUYA's interpretation pipeline.
 *
 *   1. load the dream (ownership enforced)
 *   2. normalise + extract entities
 *   3. identify themes
 *   4. build retrieval queries
 *   5. search reference chunks
 *   6. rank passages
 *   7. send only the relevant evidence to the model
 *   8. generate a structured interpretation
 *   9. attach citations
 *  10. store the interpretation
 *
 * Steps 7–8 are skipped, not failed, when no model provider is configured or
 * the provider errors: the deterministic local strategy produces the reading
 * from the same evidence.
 */
export async function interpretDream(input: InterpretDreamInput): Promise<InterpretDreamResult> {
  const { userId, dreamId, style } = input;

  const dream = await prisma.dream.findFirst({
    where: { id: dreamId, userId },
    select: {
      id: true,
      content: true,
      normalizedText: true,
      language: true,
      intent: true,
      user: {
        select: { aiMemoryEnabled: true, aiPersonalizationEnabled: true, name: true },
      },
    },
  });

  if (!dream) return { ok: false, reason: 'dream_not_found' };

  const maintenance = await getSetting('maintenanceMode');
  if (maintenance) return { ok: false, reason: 'maintenance' };

  const quota = await checkInterpretationQuota(userId, input.tier, { role: input.role });
  if (!quota.allowed) {
    return {
      ok: false,
      reason: 'limit_reached',
      quota: { used: quota.used, limit: quota.limit, remaining: quota.remaining },
    };
  }

  const aiConfig = await getAIConfig();
  const rate = await checkRateLimit({
    key: `interpret:${userId}`,
    limit: aiConfig.rateLimitPerHour,
    windowMs: 60 * 60 * 1000,
  });

  if (!rate.allowed) return { ok: false, reason: 'rate_limited' };

  // --- 1–4: normalise, extract, themes, queries ---------------------------
  const text = dream.normalizedText || dream.content;
  const extraction = extractDreamEntities(text);
  const safety = assessDreamSafety(dream.content);

  // --- 5–6: retrieval ------------------------------------------------------
  // The style's own bias, widened by whatever topic routing the caller supplied.
  const preferredTraditions = Array.from(
    new Set([
      ...((STYLE_TRADITION_BIAS[style] ?? []) as Tradition[]),
      ...(input.preferredTraditions ?? []),
    ]),
  );
  let passages: RetrievedPassage[] = [];

  const retrievalEnabled = await getSetting('referenceRetrievalEnabled');
  if (retrievalEnabled) {
    try {
      passages = await retrievePassages(
        {
          text,
          extraction,
          preferredTraditions,
          // Biases the ranking toward reference categories that suit the topic.
          topic: dream.intent ?? null,
        },
        { topK: aiConfig.retrievalChunkCount },
      );
    } catch (error) {
      // Retrieval is grounding, not a hard dependency.
      console.error('[RUYA] retrieval failed', error);
      passages = [];
    }
  }

  const meanings = await loadSymbolMeanings(
    extraction.symbols.map((symbol) => symbol.slug),
    dream.language || 'en',
  );

  // --- Memory context (only when the dreamer allows it) -------------------
  const memoryEnabled = dream.user.aiMemoryEnabled && dream.user.aiPersonalizationEnabled;
  const memoryContext = memoryEnabled ? await buildMemoryContext(userId, dreamId) : null;

  // --- 7–8: generate ------------------------------------------------------
  const provider = getAIProvider();
  let output: InterpretationOutput | null = null;
  let generatedBy: 'model' | 'local' = 'local';
  let providerName = 'MOCK';
  let modelName = 'ruya-local-synthesis';

  if (provider) {
    const messages = buildInterpretationMessages({
      dreamText: dream.content,
      style,
      extraction,
      passages,
      memoryEnabled,
      memoryContext,
      recurringContext: null,
    });

    try {
      const completion = await provider.complete({
        messages,
        model: aiConfig.model || provider.defaultModel,
        temperature: aiConfig.temperature,
        json: true,
      });

      output = softenInterpretation(parseInterpretationResponse(completion.text));
      generatedBy = 'model';
      providerName = completion.provider;
      modelName = completion.model;

      await recordAIRequest({
        userId,
        dreamId,
        provider: completion.provider,
        model: completion.model,
        usage: completion.usage,
        latencyMs: completion.latencyMs,
        status: 'SUCCESS',
        rates: provider.rates(completion.model),
      });
    } catch (error) {
      const message =
        error instanceof InterpretationValidationError
          ? `schema validation failed: ${error.issues.join('; ')}`
          : error instanceof AIProviderError
            ? error.message
            : 'unknown provider error';

      await recordAIRequest({
        userId,
        dreamId,
        provider: provider.name,
        model: aiConfig.model || provider.defaultModel,
        status:
          error instanceof AIProviderError && error.status === 429 ? 'RATE_LIMITED' : 'ERROR',
        error: message,
      });

      await trackEvent('interpretation_failed', {
        userId,
        props: { reason: error instanceof AIProviderError ? 'provider' : 'validation' },
      });
    }
  }

  // --- Deterministic fallback (also the whole path when no key is set) ----
  if (!output) {
    output = softenInterpretation(
      synthesizeInterpretation({ dreamText: dream.content, style, extraction, passages, meanings }),
    );
    generatedBy = 'local';
    providerName = 'MOCK';
    modelName = 'ruya-local-synthesis';
  }

  // --- 9–10: citations + persistence --------------------------------------
  const citations = passages.slice(0, 8);
  const groundingScore =
    passages.length === 0
      ? 0
      : Math.min(1, passages.reduce((sum, passage) => sum + passage.score, 0) / passages.length);

  const created = await prisma.$transaction(async (tx) => {
    // One interpretation per dream per style: regenerating replaces it.
    await tx.dreamInterpretation.deleteMany({ where: { dreamId, userId, style } });

    const interpretation = await tx.dreamInterpretation.create({
      data: {
        dreamId,
        userId,
        style,
        status: 'READY',
        title: output.title,
        summary: deriveSummary(output.reading),
        overall: output.reading,
        /*
         * The perspective columns are deliberately left empty. RUYA now speaks
         * with one voice: the reading is a single piece of prose rather than a
         * psychological, traditional, jungian and symbolic section in parallel.
         * The columns remain so older rows stay readable.
         */
        psychological: null,
        traditional: null,
        jungian: null,
        symbolic: null,
        detectedPeople: extraction.people.slice(0, 6),
        detectedPlaces: extraction.places.slice(0, 6),
        themes: output.themes,
        // "What stands out" is stored here, reusing the existing JSON column.
        symbolReadings: output.standOut.map((item) => ({
          name: item.label,
          context: '',
          meaning: item.note,
          traditions: [],
          sources: [],
        })) as never,
        gentlePerspective: output.gentlePerspective || null,
        reflectionQuestions: [],
        disclaimers: output.disclaimers,
        confidence: output.confidence,
        groundingScore: Math.round(groundingScore * 1000) / 1000,
        provider: providerName,
        model: modelName,
        promptVersion: PROMPT_VERSION,
        citations: {
          create: citations.map((passage) => ({
            documentId: passage.documentId,
            chunkId: passage.chunkId,
            relevance: passage.score,
            excerpt: passage.content.slice(0, 400),
            title: passage.title,
            author: passage.author,
            tradition: passage.tradition,
            // Provenance is copied at citation time so the reference stays
            // readable and correctly attributed even if the source is later
            // re-imported or edited.
            chapter: passage.chapter,
            section: passage.section,
            source: passage.source,
            language: passage.language,
          })),
        },
      },
      select: { id: true },
    });

    // Keep the dream's detected emotions/people in step with the model output.
    const modelEmotions = output.emotions.slice(0, 5);
    if (modelEmotions.length > 0) {
      await tx.dreamEmotion.deleteMany({ where: { dreamId, userId } });
      await tx.dreamEmotion.createMany({
        data: modelEmotions.map((emotion) => ({
          dreamId,
          userId,
          label: emotion.label,
          intensity: emotion.intensity,
          valence: 0,
        })),
        skipDuplicates: true,
      });
    }

    return interpretation;
  });

  await incrementUsage(userId, 'INTERPRETATION');

  // Recurrence detection is a nice-to-have; never fail the request for it.
  let related: RelatedDream[] = [];
  if (memoryEnabled) {
    try {
      related = await detectAndStoreRelations(userId, dreamId);
      if (related.length > 0) {
        await prisma.dream.updateMany({
          where: { id: dreamId, userId },
          data: { recurring: true },
        });
      }
    } catch (error) {
      console.error('[RUYA] relation detection failed', error);
    }
  }

  await bumpSymbolPopularity(extraction.symbols.map((symbol) => symbol.slug));

  await trackEvent('dream_interpreted', {
    userId,
    props: {
      style,
      generatedBy,
      provider: providerName,
      passages: passages.length,
      symbols: extraction.symbols.length,
      confidence: output.confidence,
    },
  });

  const updatedQuota = await checkInterpretationQuota(userId, input.tier, { role: input.role });

  return {
    ok: true,
    interpretationId: created.id,
    output,
    related,
    safety,
    generatedBy,
    provider: providerName,
    model: modelName,
    grounding: { passages: passages.length, citations: citations.length },
    quota: {
      used: updatedQuota.used,
      limit: updatedQuota.limit,
      remaining: updatedQuota.remaining,
    },
  };
}

/**
 * Compact summary of the dreamer's own recurring material.
 * Deliberately small — it is context, not a second prompt.
 */
async function buildMemoryContext(userId: string, excludeDreamId: string): Promise<string | null> {
  const since = new Date();
  since.setDate(since.getDate() - 90);

  const rows = await prisma.dreamSymbol.groupBy({
    by: ['canonicalName'],
    where: { userId, dream: { dreamDate: { gte: since }, isDraft: false, id: { not: excludeDreamId } } },
    _count: { _all: true },
    orderBy: { _count: { canonicalName: 'desc' } },
    take: 8,
  });

  const recurring = rows.filter((row) => row._count._all >= 2);
  if (recurring.length === 0) return null;

  const total = await prisma.dream.count({
    where: { userId, isDraft: false, dreamDate: { gte: since }, id: { not: excludeDreamId } },
  });

  return `Over the last 90 days this dreamer recorded ${total} dreams. The symbols that recur most are: ${recurring
    .map((row) => `${row.canonicalName} (${row._count._all})`)
    .join(', ')}. Treat this only as repetition in their own records; it establishes no cause.`;
}

async function bumpSymbolPopularity(slugs: readonly string[]): Promise<void> {
  if (slugs.length === 0) return;
  try {
    await prisma.symbol.updateMany({
      where: { slug: { in: [...slugs] } },
      data: { popularity: { increment: 1 } },
    });
  } catch {
    /* analytics only */
  }
}

export interface InterpretationRecord {
  id: string;
  style: InterpretationStyle;
  title: string;
  summary: string;
  overall: string;
  psychological: string | null;
  traditional: string | null;
  jungian: string | null;
  symbolic: string | null;
  themes: string[];
  reflectionQuestions: string[];
  disclaimers: string[];
  /** Closing reflective line. Null on readings produced before it existed. */
  gentlePerspective: string | null;
  confidence: number;
  groundingScore: number;
  provider: string | null;
  model: string | null;
  createdAt: Date;
  symbolReadings: Array<{
    name: string;
    context: string;
    meaning: string;
    traditions: string[];
    sources: number[];
  }>;
  citations: Array<{
    id: string;
    relevance: number;
    excerpt: string | null;
    title: string;
    author: string;
    tradition: Tradition;
    documentId: string;
  }>;
}

export async function getLatestInterpretation(
  userId: string,
  dreamId: string,
): Promise<InterpretationRecord | null> {
  const record = await prisma.dreamInterpretation.findFirst({
    where: { dreamId, userId, status: 'READY' },
    orderBy: { createdAt: 'desc' },
    include: {
      citations: {
        orderBy: { relevance: 'desc' },
        select: {
          id: true,
          relevance: true,
          excerpt: true,
          title: true,
          author: true,
          tradition: true,
          documentId: true,
        },
      },
    },
  });

  if (!record) return null;

  return {
    id: record.id,
    style: record.style,
    title: record.title,
    summary: record.summary,
    overall: record.overall,
    psychological: record.psychological,
    traditional: record.traditional,
    jungian: record.jungian,
    symbolic: record.symbolic,
    themes: record.themes,
    reflectionQuestions: record.reflectionQuestions,
    disclaimers: record.disclaimers,
    gentlePerspective: record.gentlePerspective,
    confidence: record.confidence,
    groundingScore: record.groundingScore,
    provider: record.provider,
    model: record.model,
    createdAt: record.createdAt,
    symbolReadings: parseSymbolReadings(record.symbolReadings),
    citations: record.citations,
  };
}

/** Defensive read of the stored symbol readings payload. */
function parseSymbolReadings(value: unknown): InterpretationRecord['symbolReadings'] {
  if (!Array.isArray(value)) return [];

  return value
    .map((entry) => {
      if (typeof entry !== 'object' || entry === null) return null;
      const record = entry as Record<string, unknown>;
      return {
        name: typeof record.name === 'string' ? record.name : '',
        context: typeof record.context === 'string' ? record.context : '',
        meaning: typeof record.meaning === 'string' ? record.meaning : '',
        traditions: Array.isArray(record.traditions)
          ? record.traditions.map((item) => String(item))
          : [],
        sources: Array.isArray(record.sources)
          ? record.sources.map((item) => Number(item)).filter((item) => Number.isFinite(item))
          : [],
      };
    })
    .filter((entry): entry is InterpretationRecord['symbolReadings'][number] =>
      entry !== null && entry.name.length > 0,
    );
}

/**
 * The stored summary is the opening of the reading.
 *
 * The reading card no longer shows a separate summary — the paragraphs are the
 * reading — but the column is required and is useful for list views and search,
 * so it is derived rather than asked for. That keeps a field's worth of output
 * tokens out of every request.
 */
function deriveSummary(reading: string): string {
  const first = reading.split(/\n{2,}/u)[0]?.trim() ?? reading.trim();
  return first.length <= 320 ? first : `${first.slice(0, 317).trimEnd()}…`;
}

export type { Prisma };
