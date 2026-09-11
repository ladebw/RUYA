import { PrismaClient } from '@prisma/client';

/**
 * A single PrismaClient per process. Next.js hot reload would otherwise open a
 * new connection pool on every edit.
 */
const globalForPrisma = globalThis as unknown as {
  __ruyaPrisma?: PrismaClient;
};

function createClient(): PrismaClient {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['warn', 'error']
        : ['error'],
  });
}

export const prisma: PrismaClient = globalForPrisma.__ruyaPrisma ?? createClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__ruyaPrisma = prisma;
}

export type { Prisma } from '@prisma/client';
