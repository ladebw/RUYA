import type { AIProviderName } from '@prisma/client';

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionRequest {
  messages: AIMessage[];
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Ask the provider for strict JSON output where it supports it. */
  json?: boolean;
  signal?: AbortSignal;
}

export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
}

export interface AICompletionResult {
  text: string;
  provider: AIProviderName;
  model: string;
  usage: AIUsage;
  latencyMs: number;
}

export interface AIEmbeddingRequest {
  texts: string[];
  model?: string;
  signal?: AbortSignal;
}

export interface AIEmbeddingResult {
  vectors: number[][];
  provider: AIProviderName;
  model: string;
  dimensions: number;
}

export interface AICostRates {
  /** USD per one million input tokens. */
  inputPerMillion: number;
  /** USD per one million output tokens. */
  outputPerMillion: number;
  /** USD per one million cached input tokens. */
  cachedInputPerMillion: number;
}

export class AIProviderError extends Error {
  readonly provider: AIProviderName;
  readonly status: number | undefined;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: { provider: AIProviderName; status?: number; retryable?: boolean; cause?: unknown },
  ) {
    super(message, { cause: options.cause });
    this.name = 'AIProviderError';
    this.provider = options.provider;
    this.status = options.status;
    this.retryable = options.retryable ?? (options.status === undefined || options.status >= 500);
  }
}

/**
 * Transport-level abstraction over a language model.
 *
 * Business logic depends only on this interface, so providers can be swapped by
 * configuration. Nothing here knows about dreams — that lives in
 * `services/interpretation`.
 */
export interface AIProvider {
  readonly name: AIProviderName;
  readonly defaultModel: string;
  /** True when the adapter has everything it needs to make a call. */
  isConfigured(): boolean;
  complete(request: AICompletionRequest): Promise<AICompletionResult>;
  embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult>;
  rates(model: string): AICostRates;
}

export function estimateCost(usage: AIUsage, rates: AICostRates): number {
  const input = (usage.inputTokens / 1_000_000) * rates.inputPerMillion;
  const cached = (usage.cachedTokens / 1_000_000) * rates.cachedInputPerMillion;
  const output = (usage.outputTokens / 1_000_000) * rates.outputPerMillion;
  const total = input + output + cached;
  // Sub-cent precision matters at scale; keep six decimals.
  return Math.round(total * 1_000_000) / 1_000_000;
}
