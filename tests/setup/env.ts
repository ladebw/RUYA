/**
 * Test environment assertions.
 *
 * Environment values themselves are supplied by `vitest.config.ts` so they are
 * guaranteed to be in place before any module (including the Prisma client) is
 * imported. This file only verifies them, loudly.
 */

if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL is required to run the suite. Set it in .env (see .env.example).',
  );
}

if (!process.env.DATABASE_URL?.includes('_test')) {
  throw new Error(
    `Refusing to run: DATABASE_URL does not look like a test database (${process.env.DATABASE_URL}).`,
  );
}
