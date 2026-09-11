import { createHash, randomBytes } from 'node:crypto';

import { prisma } from '@/db/client';
import type { AuthTokenPurpose } from '@prisma/client';

const TOKEN_TTL_MS: Record<AuthTokenPurpose, number> = {
  PASSWORD_RESET: 60 * 60 * 1000, // 1 hour
  EMAIL_VERIFICATION: 60 * 60 * 24 * 2, // 48 hours
};

/**
 * Tokens are emailed to the user and stored only as a SHA-256 digest, so a
 * database leak cannot be replayed into an account takeover.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface IssuedToken {
  token: string;
  expiresAt: Date;
}

export async function issueAuthToken(
  userId: string,
  purpose: AuthTokenPurpose,
): Promise<IssuedToken> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS[purpose]);

  // Any outstanding token for the same purpose is invalidated.
  await prisma.authToken.updateMany({
    where: { userId, purpose, usedAt: null },
    data: { usedAt: new Date() },
  });

  await prisma.authToken.create({
    data: { userId, purpose, tokenHash: hashToken(token), expiresAt },
  });

  return { token, expiresAt };
}

export interface ConsumedToken {
  userId: string;
}

/**
 * Consume a token exactly once. Returns null when the token is unknown,
 * already used, or expired.
 */
export async function consumeAuthToken(
  token: string,
  purpose: AuthTokenPurpose,
): Promise<ConsumedToken | null> {
  if (!token) return null;

  const record = await prisma.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, purpose: true, usedAt: true, expiresAt: true },
  });

  if (!record) return null;
  if (record.purpose !== purpose) return null;
  if (record.usedAt !== null) return null;
  if (record.expiresAt.getTime() <= Date.now()) return null;

  const consumed = await prisma.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  if (consumed.count !== 1) return null;

  return { userId: record.userId };
}

export async function pruneExpiredTokens(now: Date = new Date()): Promise<number> {
  const result = await prisma.authToken.deleteMany({
    where: { expiresAt: { lte: now } },
  });
  return result.count;
}
