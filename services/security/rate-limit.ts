import { prisma } from '@/db/client';

export interface RateLimitOptions {
  /** Bucket identifier, e.g. `interpret:${userId}`. */
  key: string;
  /** Maximum number of operations allowed inside the window. */
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  limit: number;
}

/**
 * Durable fixed-window rate limiter.
 *
 * Stored in PostgreSQL so limits hold across server instances and restarts —
 * an in-memory counter would silently reset on every deploy and would not work
 * on serverless platforms.
 */
export async function checkRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
  const now = new Date();

  if (limit <= 0) {
    return { allowed: true, remaining: Number.MAX_SAFE_INTEGER, resetAt: now, limit };
  }

  const existing = await prisma.rateLimitEntry.findUnique({ where: { key } });

  if (!existing || existing.expiresAt.getTime() <= now.getTime()) {
    const resetAt = new Date(now.getTime() + windowMs);
    await prisma.rateLimitEntry.upsert({
      where: { key },
      create: { key, count: 1, windowStart: now, expiresAt: resetAt },
      update: { count: 1, windowStart: now, expiresAt: resetAt },
    });
    return { allowed: true, remaining: limit - 1, resetAt, limit };
  }

  const updated = await prisma.rateLimitEntry.update({
    where: { key },
    data: { count: { increment: 1 } },
  });

  return {
    allowed: updated.count <= limit,
    remaining: Math.max(0, limit - updated.count),
    resetAt: updated.expiresAt,
    limit,
  };
}

/** Remove answered buckets so the table cannot grow without bound. */
export async function pruneRateLimits(now: Date = new Date()): Promise<number> {
  const result = await prisma.rateLimitEntry.deleteMany({
    where: { expiresAt: { lte: now } },
  });
  return result.count;
}
