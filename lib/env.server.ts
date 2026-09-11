import { z } from 'zod';

/**
 * Server-only environment access. Never import this from a client component —
 * several values are secrets.
 */

const booleanish = z
  .string()
  .optional()
  .transform((value) => value === undefined || value === '' || value === 'true' || value === '1');

const numeric = (fallback: number) =>
  z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value.trim() === '') return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    });

const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  APP_URL: z.string().default('http://localhost:3000'),
  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET must be at least 16 characters'),
  AUTH_TRUST_HOST: booleanish,

  AI_PROVIDER: z.enum(['deepseek', 'openai', 'gemini', 'mock']).default('mock'),
  AI_MODEL: z.string().default('deepseek-chat'),
  AI_FALLBACK_PROVIDER: z.enum(['deepseek', 'openai', 'gemini', 'mock', '']).default(''),
  AI_FALLBACK_MODEL: z.string().default(''),

  DEEPSEEK_API_KEY: z.string().default(''),
  DEEPSEEK_BASE_URL: z.string().default('https://api.deepseek.com'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_BASE_URL: z.string().default('https://generativelanguage.googleapis.com/v1beta'),

  EMBEDDING_PROVIDER: z.enum(['openai', 'gemini', 'local']).default('local'),
  EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  EMBEDDING_DIMENSIONS: numeric(256),

  RAG_ENABLED: booleanish,
  RAG_TOP_K: numeric(6),
  RAG_MAX_CONTEXT_CHARS: numeric(12_000),
  AI_TEMPERATURE: numeric(0.4),
  AI_MAX_OUTPUT_TOKENS: numeric(2400),
  AI_REQUEST_TIMEOUT_MS: numeric(60_000),

  RATE_LIMIT_INTERPRETATIONS_PER_HOUR: numeric(20),
  RATE_LIMIT_AUTH_ATTEMPTS_PER_15MIN: numeric(10),

  ALLOW_DEV_SEED: booleanish,
  DEV_ADMIN_EMAIL: z.string().default('walid@gmail.com'),
  DEV_ADMIN_PASSWORD: z.string().default('123456'),
  SEED_ADMIN_EMAIL: z.string().default(''),
  SEED_ADMIN_PASSWORD: z.string().default(''),

  EMAIL_SERVER: z.string().default(''),
  EMAIL_FROM: z.string().default('RUYA <no-reply@ruya.app>'),
  WEB_PUSH_PUBLIC_KEY: z.string().default(''),
  WEB_PUSH_PRIVATE_KEY: z.string().default(''),
  STRIPE_SECRET_KEY: z.string().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().default(''),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

/**
 * Parse and cache the server environment. Throws a readable error listing
 * every problem at once so misconfiguration is obvious at boot.
 */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid server environment:\n${details}`);
  }

  cached = parsed.data;
  return cached;
}

/** Test-only escape hatch so suites can change env between cases. */
export function resetServerEnvCache(): void {
  cached = null;
}

export function isProduction(): boolean {
  return getServerEnv().NODE_ENV === 'production';
}
