import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * Vitest configuration.
 *
 * `.env` is read through Vite's own loader, so the suite has no extra
 * dependency and reads exactly the same file the application does.
 *
 * The React plugin is deliberately not used: tests need JSX transformed, not
 * Fast Refresh, and Vite's esbuild pass handles that directly — which also
 * avoids a Vite/plugin type-version clash.
 */
const fileEnv = loadEnv('test', process.cwd(), '');

const testDatabaseUrl = fileEnv.TEST_DATABASE_URL ?? process.env.TEST_DATABASE_URL ?? '';

export default defineConfig({
  // tsconfig uses `"jsx": "preserve"` for Next.js, so the JSX runtime has to be
  // selected explicitly for the test transform.
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'react',
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup/env.ts'],
    globalSetup: ['./tests/setup/global-setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // Integration suites share one PostgreSQL database, so they must not race.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 90_000,
    env: {
      NODE_ENV: 'test',
      // Prisma reads DATABASE_URL when the client is constructed.
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      AUTH_SECRET: fileEnv.AUTH_SECRET ?? 'test-secret-value-for-the-ruya-suite',
      APP_URL: 'http://localhost:3000',
      ALLOW_DEV_SEED: 'false',
      // Deterministic, offline AI behaviour: with no provider key the
      // deterministic local strategy runs instead of a network call.
      AI_PROVIDER: 'mock',
      EMBEDDING_PROVIDER: 'local',
      EMBEDDING_DIMENSIONS: '256',
      RAG_ENABLED: 'true',
      RAG_TOP_K: '5',
      RAG_MAX_CONTEXT_CHARS: '12000',
      AI_TEMPERATURE: '0.4',
      AI_MAX_OUTPUT_TOKENS: '2400',
      AI_REQUEST_TIMEOUT_MS: '5000',
      RATE_LIMIT_INTERPRETATIONS_PER_HOUR: '1000',
      RATE_LIMIT_AUTH_ATTEMPTS_PER_15MIN: '1000',
      DEEPSEEK_API_KEY: '',
      OPENAI_API_KEY: '',
      GEMINI_API_KEY: '',
    },
  },
});
