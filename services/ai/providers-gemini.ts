import { getServerEnv } from '@/lib/env.server';
import {
  AIProviderError,
  type AICompletionRequest,
  type AICompletionResult,
  type AIEmbeddingRequest,
  type AIEmbeddingResult,
  type AICostRates,
  type AIProvider,
} from '@/services/ai/types';

interface GeminiPart {
  text?: string;
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    cachedContentTokenCount?: number;
  };
  error?: { message?: string; status?: string };
}

interface GeminiBatchEmbedResponse {
  embeddings?: Array<{ values?: number[] }>;
  error?: { message?: string };
}

/**
 * Google Gemini adapter.
 *
 * Uses the REST API directly rather than an SDK so the bundle stays small and
 * the provider can be swapped without touching application code.
 */
export class GeminiProvider implements AIProvider {
  readonly name = 'GEMINI' as const;
  readonly defaultModel: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options: { apiKey: string; baseUrl: string; defaultModel: string }) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.defaultModel = options.defaultModel;
  }

  isConfigured(): boolean {
    return this.apiKey.trim().length > 0;
  }

  rates(): AICostRates {
    // Gemini Flash class pricing, USD per million tokens.
    return { inputPerMillion: 0.1, cachedInputPerMillion: 0.025, outputPerMillion: 0.4 };
  }

  private async post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const env = getServerEnv();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.AI_REQUEST_TIMEOUT_MS);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as T & {
        error?: { message?: string };
      };

      if (!response.ok) {
        throw new AIProviderError(payload.error?.message ?? `Gemini returned ${response.status}`, {
          provider: 'GEMINI',
          status: response.status,
          retryable: response.status >= 500 || response.status === 429,
        });
      }

      return payload;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;
      throw new AIProviderError('Gemini request failed', {
        provider: 'GEMINI',
        retryable: true,
        cause: error,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResult> {
    const env = getServerEnv();
    const model = request.model ?? this.defaultModel;
    const startedAt = Date.now();

    const systemMessages = request.messages.filter((message) => message.role === 'system');
    const conversation = request.messages.filter((message) => message.role !== 'system');

    const payload = await this.post<GeminiResponse>(
      `/models/${encodeURIComponent(model)}:generateContent`,
      {
        ...(systemMessages.length > 0
          ? {
              systemInstruction: {
                parts: systemMessages.map((message) => ({ text: message.content })),
              },
            }
          : {}),
        contents: conversation.map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.content }],
        })),
        generationConfig: {
          temperature: request.temperature ?? env.AI_TEMPERATURE,
          maxOutputTokens: request.maxOutputTokens ?? env.AI_MAX_OUTPUT_TOKENS,
          ...(request.json ? { responseMimeType: 'application/json' } : {}),
        },
      },
      request.signal,
    );

    const text =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      throw new AIProviderError('Gemini returned an empty completion', {
        provider: 'GEMINI',
        retryable: true,
      });
    }

    return {
      text,
      provider: 'GEMINI',
      model,
      usage: {
        inputTokens: payload.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: payload.usageMetadata?.candidatesTokenCount ?? 0,
        cachedTokens: payload.usageMetadata?.cachedContentTokenCount ?? 0,
      },
      latencyMs: Date.now() - startedAt,
    };
  }

  async embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult> {
    const env = getServerEnv();
    const model = request.model ?? env.EMBEDDING_MODEL;

    if (request.texts.length === 0) {
      return { vectors: [], provider: 'GEMINI', model, dimensions: 0 };
    }

    const payload = await this.post<GeminiBatchEmbedResponse>(
      `/models/${encodeURIComponent(model)}:batchEmbedContents`,
      {
        requests: request.texts.map((text) => ({
          model: `models/${model}`,
          content: { parts: [{ text }] },
        })),
      },
      request.signal,
    );

    const vectors = (payload.embeddings ?? [])
      .map((item) => item.values ?? [])
      .filter((vector) => vector.length > 0);

    if (vectors.length !== request.texts.length) {
      throw new AIProviderError('Gemini returned an unexpected number of embeddings', {
        provider: 'GEMINI',
        retryable: true,
      });
    }

    return { vectors, provider: 'GEMINI', model, dimensions: vectors[0]?.length ?? 0 };
  }
}

export function createGeminiProvider(): GeminiProvider {
  const env = getServerEnv();
  return new GeminiProvider({
    apiKey: env.GEMINI_API_KEY,
    baseUrl: env.GEMINI_BASE_URL,
    defaultModel: env.AI_MODEL?.startsWith('gemini') ? env.AI_MODEL : 'gemini-2.0-flash',
  });
}
