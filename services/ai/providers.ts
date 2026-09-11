import type { AIProviderName } from '@prisma/client';

import { getServerEnv } from '@/lib/env.server';
import { localEmbed } from '@/services/ai/embeddings';
import {
  AIProviderError,
  type AICompletionRequest,
  type AICompletionResult,
  type AIEmbeddingRequest,
  type AIEmbeddingResult,
  type AICostRates,
  type AIProvider,
} from '@/services/ai/types';

interface OpenAICompatibleConfig {
  name: AIProviderName;
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  rates: AICostRates;
  supportsJsonMode: boolean;
}

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
  error?: { message?: string };
}

interface EmbeddingsResponse {
  data?: Array<{ embedding?: number[] }>;
  error?: { message?: string };
}

async function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  provider: AIProviderName,
  externalSignal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onAbort, { once: true });

  try {
    return await run(controller.signal);
  } catch (error) {
    if (error instanceof AIProviderError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AIProviderError(`${provider} request timed out`, {
        provider,
        status: 504,
        retryable: true,
        cause: error,
      });
    }
    throw new AIProviderError(`${provider} request failed`, {
      provider,
      retryable: true,
      cause: error,
    });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Adapter for any OpenAI-compatible Chat Completions API.
 * Used for both OpenAI and DeepSeek, which share the wire format.
 */
export class OpenAICompatibleProvider implements AIProvider {
  readonly name: AIProviderName;
  readonly defaultModel: string;

  private readonly config: OpenAICompatibleConfig;

  constructor(config: OpenAICompatibleConfig) {
    this.config = config;
    this.name = config.name;
    this.defaultModel = config.defaultModel;
  }

  isConfigured(): boolean {
    return this.config.apiKey.trim().length > 0;
  }

  rates(): AICostRates {
    return this.config.rates;
  }

  private url(path: string): string {
    return `${this.config.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResult> {
    const env = getServerEnv();
    const model = request.model ?? this.defaultModel;
    const startedAt = Date.now();

    const result = await withTimeout(
      async (signal) => {
        const response = await fetch(this.url('/chat/completions'), {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${this.config.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: request.messages.map((message) => ({
              role: message.role,
              content: message.content,
            })),
            temperature: request.temperature ?? env.AI_TEMPERATURE,
            max_tokens: request.maxOutputTokens ?? env.AI_MAX_OUTPUT_TOKENS,
            stream: false,
            ...(request.json && this.config.supportsJsonMode
              ? { response_format: { type: 'json_object' } }
              : {}),
          }),
          signal,
        });

        const payload = (await response.json().catch(() => ({}))) as ChatCompletionResponse;

        if (!response.ok) {
          throw new AIProviderError(
            payload.error?.message ?? `${this.name} returned ${response.status}`,
            {
              provider: this.name,
              status: response.status,
              retryable: response.status >= 500 || response.status === 429,
            },
          );
        }

        return payload;
      },
      env.AI_REQUEST_TIMEOUT_MS,
      this.name,
      request.signal,
    );

    const text = result.choices?.[0]?.message?.content ?? '';
    if (!text) {
      throw new AIProviderError(`${this.name} returned an empty completion`, {
        provider: this.name,
        retryable: true,
      });
    }

    return {
      text,
      provider: this.name,
      model,
      usage: {
        inputTokens: result.usage?.prompt_tokens ?? 0,
        outputTokens: result.usage?.completion_tokens ?? 0,
        cachedTokens: result.usage?.prompt_tokens_details?.cached_tokens ?? 0,
      },
      latencyMs: Date.now() - startedAt,
    };
  }

  async embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult> {
    const env = getServerEnv();
    const model = request.model ?? env.EMBEDDING_MODEL;
    const startedAt = Date.now();

    if (request.texts.length === 0) {
      return { vectors: [], provider: this.name, model, dimensions: 0 };
    }

    const payload = await withTimeout(
      async (signal) => {
        const response = await fetch(this.url('/embeddings'), {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${this.config.apiKey}`,
          },
          body: JSON.stringify({ model, input: request.texts }),
          signal,
        });

        const body = (await response.json().catch(() => ({}))) as EmbeddingsResponse;

        if (!response.ok) {
          throw new AIProviderError(body.error?.message ?? `${this.name} embeddings failed`, {
            provider: this.name,
            status: response.status,
            retryable: response.status >= 500 || response.status === 429,
          });
        }

        return body;
      },
      env.AI_REQUEST_TIMEOUT_MS,
      this.name,
      request.signal,
    );

    const vectors = (payload.data ?? [])
      .map((item) => item.embedding ?? [])
      .filter((vector) => vector.length > 0);

    if (vectors.length !== request.texts.length) {
      throw new AIProviderError(`${this.name} returned an unexpected number of embeddings`, {
        provider: this.name,
        retryable: true,
      });
    }

    void startedAt;
    return {
      vectors,
      provider: this.name,
      model,
      dimensions: vectors[0]?.length ?? 0,
    };
  }
}

export function createDeepSeekProvider(): OpenAICompatibleProvider {
  const env = getServerEnv();
  return new OpenAICompatibleProvider({
    name: 'DEEPSEEK',
    apiKey: env.DEEPSEEK_API_KEY,
    baseUrl: env.DEEPSEEK_BASE_URL,
    defaultModel: env.AI_MODEL || 'deepseek-chat',
    supportsJsonMode: true,
    // Published DeepSeek pricing, USD per million tokens (cache hit / miss).
    rates: { inputPerMillion: 0.27, cachedInputPerMillion: 0.07, outputPerMillion: 1.1 },
  });
}

export function createOpenAIProvider(): OpenAICompatibleProvider {
  const env = getServerEnv();
  return new OpenAICompatibleProvider({
    name: 'OPENAI',
    apiKey: env.OPENAI_API_KEY,
    baseUrl: env.OPENAI_BASE_URL,
    defaultModel: env.AI_MODEL?.startsWith('gpt') ? env.AI_MODEL : 'gpt-4o-mini',
    supportsJsonMode: true,
    rates: { inputPerMillion: 0.15, cachedInputPerMillion: 0.075, outputPerMillion: 0.6 },
  });
}

/** Offline embedder used whenever no external embedding provider is configured. */
export class LocalEmbeddingProvider {
  readonly name: AIProviderName = 'MOCK';

  isConfigured(): boolean {
    return true;
  }

  async embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult> {
    const dimensions = getServerEnv().EMBEDDING_DIMENSIONS;
    return {
      vectors: request.texts.map((text) => localEmbed(text, dimensions)),
      provider: 'MOCK',
      model: 'ruya-local-hash-v1',
      dimensions,
    };
  }
}

/**
 * Scripted provider for tests. Deterministic and network-free.
 */
export class ScriptedProvider implements AIProvider {
  readonly name: AIProviderName = 'MOCK';
  readonly defaultModel = 'ruya-scripted';
  readonly calls: AICompletionRequest[] = [];

  constructor(private readonly responses: string[] = []) {}

  isConfigured(): boolean {
    return true;
  }

  rates(): AICostRates {
    return { inputPerMillion: 0, cachedInputPerMillion: 0, outputPerMillion: 0 };
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResult> {
    this.calls.push(request);
    const text = this.responses.shift() ?? '{}';
    return {
      text,
      provider: this.name,
      model: this.defaultModel,
      usage: { inputTokens: 10, outputTokens: 20, cachedTokens: 0 },
      latencyMs: 1,
    };
  }

  async embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult> {
    return {
      vectors: request.texts.map((text) => localEmbed(text, 64)),
      provider: this.name,
      model: 'ruya-scripted-embed',
      dimensions: 64,
    };
  }
}
