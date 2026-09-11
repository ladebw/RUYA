import type { AIProviderName, AIRequestStatus } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { LocalEmbeddingProvider, createDeepSeekProvider, createOpenAIProvider } from '@/services/ai/providers';
import { createGeminiProvider } from '@/services/ai/providers-gemini';
import {
  estimateCost,
  type AIEmbeddingResult,
  type AIProvider,
  type AIUsage,
} from '@/services/ai/types';

export * from '@/services/ai/types';
export * from '@/services/ai/embeddings';
export { OpenAICompatibleProvider, LocalEmbeddingProvider, ScriptedProvider } from '@/services/ai/providers';

function buildProvider(name: string): AIProvider | null {
  switch (name) {
    case 'deepseek':
      return createDeepSeekProvider();
    case 'openai':
      return createOpenAIProvider();
    case 'gemini':
      return createGeminiProvider();
    default:
      return null;
  }
}

/**
 * Resolve the configured language model provider.
 *
 * Returns `null` when RUYA is running without credentials — the interpretation
 * service then uses its deterministic local strategy instead of failing. This
 * keeps the whole product usable offline and in CI.
 */
export function getAIProvider(): AIProvider | null {
  const env = getServerEnv();
  const provider = buildProvider(env.AI_PROVIDER);
  if (provider?.isConfigured()) return provider;

  // Fall back to any provider that does have credentials.
  for (const candidate of ['deepseek', 'openai', 'gemini']) {
    if (candidate === env.AI_PROVIDER) continue;
    const fallback = buildProvider(candidate);
    if (fallback?.isConfigured()) return fallback;
  }

  return null;
}

export function getFallbackProvider(): AIProvider | null {
  const env = getServerEnv();
  if (!env.AI_FALLBACK_PROVIDER) return null;
  const provider = buildProvider(env.AI_FALLBACK_PROVIDER);
  return provider?.isConfigured() ? provider : null;
}

/** Embeddings always resolve: the local embedder is the floor, never a failure. */
export function getEmbeddingProvider(): { embed: AIProvider['embed']; name: AIProviderName; model: string } {
  const env = getServerEnv();

  if (env.EMBEDDING_PROVIDER === 'openai' && env.OPENAI_API_KEY) {
    const provider = createOpenAIProvider();
    return { embed: provider.embed.bind(provider), name: 'OPENAI', model: env.EMBEDDING_MODEL };
  }

  if (env.EMBEDDING_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    const provider = createGeminiProvider();
    return { embed: provider.embed.bind(provider), name: 'GEMINI', model: env.EMBEDDING_MODEL };
  }

  const local = new LocalEmbeddingProvider();
  return { embed: local.embed.bind(local), name: 'MOCK', model: 'ruya-local-hash-v1' };
}

export async function embedTexts(texts: string[]): Promise<AIEmbeddingResult> {
  if (texts.length === 0) {
    return { vectors: [], provider: 'MOCK', model: 'ruya-local-hash-v1', dimensions: 0 };
  }
  return getEmbeddingProvider().embed({ texts });
}

export async function embedText(text: string): Promise<number[]> {
  const result = await embedTexts([text]);
  return result.vectors[0] ?? [];
}

export interface RecordAIRequestInput {
  userId?: string | null;
  dreamId?: string | null;
  provider: AIProviderName;
  model: string;
  operation?: string;
  usage?: AIUsage;
  latencyMs?: number;
  status?: AIRequestStatus;
  error?: string | null;
  rates?: { inputPerMillion: number; cachedInputPerMillion: number; outputPerMillion: number };
}

/**
 * Persist every model call so /admin/ai can report real usage and cost.
 * Never allowed to break the user's request.
 */
export async function recordAIRequest(input: RecordAIRequestInput): Promise<void> {
  const usage = input.usage ?? { inputTokens: 0, outputTokens: 0, cachedTokens: 0 };

  try {
    await prisma.aIRequest.create({
      data: {
        userId: input.userId ?? null,
        dreamId: input.dreamId ?? null,
        provider: input.provider,
        model: input.model,
        operation: input.operation ?? 'interpretation',
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cachedTokens: usage.cachedTokens,
        latencyMs: input.latencyMs ?? 0,
        status: input.status ?? 'SUCCESS',
        error: input.error ?? null,
        estimatedCostUsd: input.rates ? estimateCost(usage, input.rates) : 0,
      },
    });
  } catch (error) {
    console.error('[RUYA] failed to record AI request', error);
  }
}
