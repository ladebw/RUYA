import type { SubscriptionTier, UsageKind } from '@prisma/client';

import { prisma } from '@/db/client';
import { getInterpretationQuota } from '@/services/admin/settings';

/** Usage is bucketed per calendar month, in UTC. */
export function currentPeriod(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
  return `${year}-${month}`;
}

export interface UsageSummary {
  kind: UsageKind;
  period: string;
  count: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
}

export async function getUsage(
  userId: string,
  kind: UsageKind,
  period = currentPeriod(),
): Promise<number> {
  const record = await prisma.usageRecord.findUnique({
    where: { userId_kind_period: { userId, kind, period } },
    select: { count: true },
  });
  return record?.count ?? 0;
}

export async function incrementUsage(
  userId: string,
  kind: UsageKind,
  amount = 1,
  period = currentPeriod(),
): Promise<number> {
  const record = await prisma.usageRecord.upsert({
    where: { userId_kind_period: { userId, kind, period } },
    create: { userId, kind, period, count: amount },
    update: { count: { increment: amount } },
    select: { count: true },
  });
  return record.count;
}

export interface QuotaCheck {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  unlimited: boolean;
  period: string;
}

/**
 * Check the monthly interpretation quota for a tier.
 * Administrators are never blocked, so support work is always possible.
 */
export async function checkInterpretationQuota(
  userId: string,
  tier: SubscriptionTier,
  options: { role?: 'USER' | 'ADMIN'; period?: string } = {},
): Promise<QuotaCheck> {
  const period = options.period ?? currentPeriod();
  const limit = await getInterpretationQuota(tier);
  const used = await getUsage(userId, 'INTERPRETATION', period);

  if (options.role === 'ADMIN' || limit <= 0) {
    return { allowed: true, used, limit, remaining: Number.MAX_SAFE_INTEGER, unlimited: true, period };
  }

  return {
    allowed: used < limit,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    unlimited: false,
    period,
  };
}

/**
 * Whether this account may open the conversation that follows a reading.
 *
 * Chat is planned as a paid capability, with one free reading a day, so this is
 * a separate decision from the reading quota above rather than another counter
 * on it. It is the single gate: when billing exists, the paywall hangs off this
 * result and no component decides for itself.
 *
 * Until then it allows everyone, so the whole conversation experience can be
 * built and tested end to end. It deliberately does not read `tier` — inferring
 * a paid state from the subscription column before billing exists would be a
 * fake entitlement, not a gate.
 */
export interface ChatEntitlement {
  allowed: boolean;
  /** Why, so a paywall can say something true and logs can explain the outcome. */
  reason: 'development' | 'entitled' | 'not_entitled';
}

export async function checkChatEntitlement(userId: string): Promise<ChatEntitlement> {
  // Async because the real implementation reads subscription and daily-usage
  // state; callers are already written to await it, so adding that later is a
  // change to this body alone.
  void userId;
  return { allowed: true, reason: 'development' };
}

export interface UsageOverview {
  interpretations: UsageSummary;
  dreams: UsageSummary;
  shareCards: UsageSummary;
}

export async function getUsageOverview(
  userId: string,
  tier: SubscriptionTier,
  role: 'USER' | 'ADMIN' = 'USER',
): Promise<UsageOverview> {
  const period = currentPeriod();
  const quota = await checkInterpretationQuota(userId, tier, { role, period });

  const [dreams, shareCards] = await Promise.all([
    getUsage(userId, 'DREAM_CREATED', period),
    getUsage(userId, 'SHARE_CARD', period),
  ]);

  return {
    interpretations: {
      kind: 'INTERPRETATION',
      period,
      count: quota.used,
      limit: quota.unlimited ? null : quota.limit,
      remaining: quota.unlimited ? null : quota.remaining,
      unlimited: quota.unlimited,
    },
    dreams: {
      kind: 'DREAM_CREATED',
      period,
      count: dreams,
      limit: null,
      remaining: null,
      unlimited: true,
    },
    shareCards: {
      kind: 'SHARE_CARD',
      period,
      count: shareCards,
      limit: null,
      remaining: null,
      unlimited: true,
    },
  };
}

export interface UsageOverviewRow {
  kind: UsageKind;
  period: string;
  total: number;
}

export async function getPlatformUsage(period = currentPeriod()): Promise<UsageOverviewRow[]> {
  const rows = await prisma.usageRecord.groupBy({
    by: ['kind', 'period'],
    where: { period },
    _sum: { count: true },
  });

  return rows.map((row) => ({
    kind: row.kind,
    period: row.period,
    total: row._sum.count ?? 0,
  }));
}
