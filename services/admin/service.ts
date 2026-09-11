import type { Prisma, SubscriptionTier, UserStatus } from '@prisma/client';

import { prisma } from '@/db/client';
import { trackEvent } from '@/services/analytics/events';

export interface AdminOverview {
  totalUsers: number;
  activeUsers30d: number;
  newUsers7d: number;
  newUsers30d: number;
  suspendedUsers: number;
  totalDreams: number;
  dreams7d: number;
  totalInterpretations: number;
  totalJournalEntries: number;
  plusSubscribers: number;
  aiRequests30d: number;
  aiTokens30d: number;
  aiEstimatedCost30d: number;
  aiErrorRate: number;
  averageLatencyMs: number;
  retention: { day1: number; day7: number; day30: number };
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [
    totalUsers,
    activeUsers30d,
    newUsers7d,
    newUsers30d,
    suspendedUsers,
    totalDreams,
    dreams7d,
    totalInterpretations,
    totalJournalEntries,
    plusSubscribers,
    aiAggregate,
    aiErrors,
    aiTotal,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { lastLoginAt: { gte: daysAgo(30) } } }),
    prisma.user.count({ where: { createdAt: { gte: daysAgo(7) } } }),
    prisma.user.count({ where: { createdAt: { gte: daysAgo(30) } } }),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.dream.count({ where: { isDraft: false } }),
    prisma.dream.count({ where: { isDraft: false, createdAt: { gte: daysAgo(7) } } }),
    prisma.dreamInterpretation.count({ where: { status: 'READY' } }),
    prisma.journalEntry.count(),
    prisma.subscription.count({ where: { tier: 'PLUS' } }),
    prisma.aIRequest.aggregate({
      where: { createdAt: { gte: daysAgo(30) } },
      _count: { _all: true },
      _sum: { inputTokens: true, outputTokens: true, estimatedCostUsd: true },
      _avg: { latencyMs: true },
    }),
    prisma.aIRequest.count({ where: { createdAt: { gte: daysAgo(30) }, status: { not: 'SUCCESS' } } }),
    prisma.aIRequest.count({ where: { createdAt: { gte: daysAgo(30) } } }),
  ]);

  const retention = await computeRetention();

  return {
    totalUsers,
    activeUsers30d,
    newUsers7d,
    newUsers30d,
    suspendedUsers,
    totalDreams,
    dreams7d,
    totalInterpretations,
    totalJournalEntries,
    plusSubscribers,
    aiRequests30d: aiAggregate._count._all,
    aiTokens30d: (aiAggregate._sum.inputTokens ?? 0) + (aiAggregate._sum.outputTokens ?? 0),
    aiEstimatedCost30d: Math.round((aiAggregate._sum.estimatedCostUsd ?? 0) * 1000) / 1000,
    aiErrorRate: aiTotal === 0 ? 0 : Math.round((aiErrors / aiTotal) * 1000) / 10,
    averageLatencyMs: Math.round(aiAggregate._avg.latencyMs ?? 0),
    retention,
  };
}

/**
 * Cohort retention: of the users who signed up exactly N days ago, what share
 * recorded a dream on the following day / week / month.
 */
async function computeRetention(): Promise<{ day1: number; day7: number; day30: number }> {
  const windows: Array<[1 | 7 | 30, number]> = [
    [1, 2],
    [7, 8],
    [30, 31],
  ];

  const output = { day1: 0, day7: 0, day30: 0 };

  for (const [label, offset] of windows) {
    const cohortStart = daysAgo(offset + 1);
    const cohortEnd = daysAgo(offset);

    const cohort = await prisma.user.findMany({
      where: { createdAt: { gte: cohortStart, lt: cohortEnd } },
      select: { id: true },
      take: 500,
    });

    if (cohort.length === 0) continue;

    const ids = cohort.map((user) => user.id);
    const returned = await prisma.dream.groupBy({
      by: ['userId'],
      where: {
        userId: { in: ids },
        createdAt: { gte: daysAgo(offset) },
      },
    });

    const value = Math.round((returned.length / cohort.length) * 100);
    if (label === 1) output.day1 = value;
    if (label === 7) output.day7 = value;
    if (label === 30) output.day30 = value;
  }

  return output;
}

export interface TopSymbolRow {
  canonicalName: string;
  count: number;
}

export async function getTopSymbols(days = 30, limit = 10): Promise<TopSymbolRow[]> {
  const rows = await prisma.dreamSymbol.groupBy({
    by: ['canonicalName'],
    where: { dream: { isDraft: false, createdAt: { gte: daysAgo(days) } } },
    _count: { _all: true },
    orderBy: { _count: { canonicalName: 'desc' } },
    take: limit,
  });

  return rows.map((row) => ({ canonicalName: row.canonicalName, count: row._count._all }));
}

export async function getTopStyles(days = 30) {
  const rows = await prisma.dreamInterpretation.groupBy({
    by: ['style'],
    where: { createdAt: { gte: daysAgo(days) } },
    _count: { _all: true },
    orderBy: { _count: { style: 'desc' } },
  });

  return rows.map((row) => ({ style: row.style, count: row._count._all }));
}

/** Aggregate dream analytics — never individual dream text. */
export interface DreamAnalytics {
  topSymbols: TopSymbolRow[];
  topEmotions: Array<{ label: string; count: number }>;
  categories: Array<{ category: string; count: number }>;
  stylePreferences: Array<{ style: string; count: number }>;
  averageWordCount: number;
  dreamsPerDay: Array<{ dayKey: string; count: number }>;
  averageLengthByStyle: Array<{ style: string; averageWords: number }>;
}

export async function getDreamAnalytics(days = 30): Promise<DreamAnalytics> {
  const since = daysAgo(days);

  const [topSymbols, emotions, categories, styles, aggregate, dreams, byStyle] = await Promise.all([
    getTopSymbols(days, 10),
    prisma.dreamEmotion.groupBy({
      by: ['label'],
      where: { dream: { isDraft: false, createdAt: { gte: since } } },
      _count: { _all: true },
      orderBy: { _count: { label: 'desc' } },
      take: 10,
    }),
    prisma.dreamSymbol.groupBy({
      by: ['category'],
      where: { dream: { isDraft: false, createdAt: { gte: since } } },
      _count: { _all: true },
      orderBy: { _count: { category: 'desc' } },
      take: 12,
    }),
    getTopStyles(days),
    prisma.dream.aggregate({
      where: { isDraft: false, createdAt: { gte: since } },
      _avg: { wordCount: true },
    }),
    prisma.dream.findMany({
      where: { isDraft: false, createdAt: { gte: since } },
      select: { createdAt: true },
      take: 5000,
    }),
    prisma.dream.groupBy({
      by: ['defaultStyle'],
      where: { isDraft: false, createdAt: { gte: since } },
      _avg: { wordCount: true },
      _count: { _all: true },
    }),
  ]);

  const perDay = new Map<string, number>();
  for (const dream of dreams) {
    const key = dream.createdAt.toISOString().slice(0, 10);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  return {
    topSymbols,
    topEmotions: emotions.map((row) => ({ label: row.label, count: row._count._all })),
    categories: categories.map((row) => ({ category: row.category, count: row._count._all })),
    stylePreferences: styles,
    averageWordCount: Math.round(aggregate._avg.wordCount ?? 0),
    dreamsPerDay: Array.from(perDay.entries())
      .map(([dayKey, count]) => ({ dayKey, count }))
      .sort((a, b) => (a.dayKey < b.dayKey ? -1 : 1)),
    averageLengthByStyle: byStyle.map((row) => ({
      style: row.defaultStyle,
      averageWords: Math.round(row._avg.wordCount ?? 0),
    })),
  };
}

export interface AIStats {
  byProviderModel: Array<{
    provider: string;
    model: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
    averageLatencyMs: number;
    errors: number;
    estimatedCostUsd: number;
  }>;
  totals: {
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
    errors: number;
    estimatedCostUsd: number;
    averageLatencyMs: number;
  };
  recentErrors: Array<{ id: string; provider: string; model: string; error: string | null; createdAt: Date }>;
}

export async function getAIStats(days = 30): Promise<AIStats> {
  const since = daysAgo(days);

  const grouped = await prisma.aIRequest.groupBy({
    by: ['provider', 'model'],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true, cachedTokens: true, estimatedCostUsd: true },
    _avg: { latencyMs: true },
  });

  const errorsByGroup = await prisma.aIRequest.groupBy({
    by: ['provider', 'model'],
    where: { createdAt: { gte: since }, status: { not: 'SUCCESS' } },
    _count: { _all: true },
  });

  const errorMap = new Map(
    errorsByGroup.map((row) => [`${row.provider}:${row.model}`, row._count._all]),
  );

  const byProviderModel = grouped.map((row) => ({
    provider: row.provider,
    model: row.model,
    requests: row._count._all,
    inputTokens: row._sum.inputTokens ?? 0,
    outputTokens: row._sum.outputTokens ?? 0,
    cachedTokens: row._sum.cachedTokens ?? 0,
    averageLatencyMs: Math.round(row._avg.latencyMs ?? 0),
    errors: errorMap.get(`${row.provider}:${row.model}`) ?? 0,
    estimatedCostUsd: Math.round((row._sum.estimatedCostUsd ?? 0) * 1_000_000) / 1_000_000,
  }));

  const recentErrors = await prisma.aIRequest.findMany({
    where: { createdAt: { gte: since }, status: { not: 'SUCCESS' } },
    select: { id: true, provider: true, model: true, error: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  return {
    byProviderModel,
    totals: {
      requests: byProviderModel.reduce((sum, row) => sum + row.requests, 0),
      inputTokens: byProviderModel.reduce((sum, row) => sum + row.inputTokens, 0),
      outputTokens: byProviderModel.reduce((sum, row) => sum + row.outputTokens, 0),
      cachedTokens: byProviderModel.reduce((sum, row) => sum + row.cachedTokens, 0),
      errors: byProviderModel.reduce((sum, row) => sum + row.errors, 0),
      estimatedCostUsd:
        Math.round(byProviderModel.reduce((sum, row) => sum + row.estimatedCostUsd, 0) * 1_000_000) /
        1_000_000,
      averageLatencyMs:
        byProviderModel.length === 0
          ? 0
          : Math.round(
              byProviderModel.reduce((sum, row) => sum + row.averageLatencyMs, 0) /
                byProviderModel.length,
            ),
    },
    recentErrors,
  };
}

export interface AdminUserFilters {
  search?: string;
  tier?: SubscriptionTier | null;
  status?: UserStatus | null;
  role?: 'USER' | 'ADMIN' | null;
  page?: number;
  pageSize?: number;
}

export async function listUsers(filters: AdminUserFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));

  const where: Prisma.UserWhereInput = {};
  if (filters.search) {
    where.OR = [
      { email: { contains: filters.search, mode: 'insensitive' } },
      { name: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  if (filters.tier) where.tier = filters.tier;
  if (filters.status) where.status = filters.status;
  if (filters.role) where.role = filters.role;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tier: true,
        status: true,
        createdAt: true,
        lastLoginAt: true,
        emailVerified: true,
        _count: { select: { dreams: true, interpretations: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total, page, pageSize };
}

export async function getAdminUserDetail(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      tier: true,
      status: true,
      locale: true,
      timezone: true,
      themePreference: true,
      onboardingCompletedAt: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
      suspendedAt: true,
      subscription: true,
      usageRecords: { orderBy: { updatedAt: 'desc' }, take: 12 },
      _count: {
        select: { dreams: true, interpretations: true, journalEntries: true, predictions: true },
      },
    },
  });
}

export interface AdminAuditContext {
  ip?: string | null;
  userAgent?: string | null;
}

/**
 * Every sensitive administrator action is recorded.
 * This is the only write path for privileged changes.
 */
export async function logAdminAction(
  actorId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  metadata: Record<string, unknown> | null,
  context: AdminAuditContext = {},
): Promise<void> {
  await prisma.adminAuditLog.create({
    data: {
      actorId,
      action,
      targetType,
      targetId,
      metadata: (metadata ?? undefined) as never,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    },
  });

  await trackEvent('admin_action', {
    userId: actorId,
    props: { action, targetType },
  });
}

export async function listAuditLogs(limit = 100) {
  return prisma.adminAuditLog.findMany({
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: Math.min(300, limit),
  });
}

export async function setUserStatus(
  actorId: string,
  targetId: string,
  status: 'ACTIVE' | 'SUSPENDED',
  context: AdminAuditContext = {},
): Promise<boolean> {
  const result = await prisma.user.updateMany({
    where: { id: targetId },
    data: { status, suspendedAt: status === 'SUSPENDED' ? new Date() : null },
  });

  if (result.count === 0) return false;

  await logAdminAction(actorId, `user.${status.toLowerCase()}`, 'User', targetId, { status }, context);
  return true;
}

export async function setUserTier(
  actorId: string,
  targetId: string,
  tier: SubscriptionTier,
  context: AdminAuditContext = {},
): Promise<boolean> {
  const result = await prisma.user.updateMany({ where: { id: targetId }, data: { tier } });
  if (result.count === 0) return false;

  await prisma.subscription.upsert({
    where: { userId: targetId },
    create: { userId: targetId, tier, status: 'ACTIVE' },
    update: { tier },
  });

  await logAdminAction(actorId, 'user.tier_changed', 'User', targetId, { tier }, context);
  return true;
}

export async function setUserRole(
  actorId: string,
  targetId: string,
  role: 'USER' | 'ADMIN',
  context: AdminAuditContext = {},
): Promise<{ ok: boolean; reason?: 'self_demotion' | 'not_found' }> {
  if (actorId === targetId && role === 'USER') {
    return { ok: false, reason: 'self_demotion' };
  }

  const result = await prisma.user.updateMany({ where: { id: targetId }, data: { role } });
  if (result.count === 0) return { ok: false, reason: 'not_found' };

  await logAdminAction(actorId, 'user.role_changed', 'User', targetId, { role }, context);
  return { ok: true };
}

/**
 * Audited access to a single dream's text.
 *
 * Reading private dream content is never part of normal administration; it
 * requires an explicit reason and is written to the audit log before the
 * content is returned.
 */
export async function viewDreamContentAudited(
  actorId: string,
  dreamId: string,
  reason: string,
  context: AdminAuditContext = {},
): Promise<{ ok: boolean; dream?: { id: string; title: string; content: string; userId: string } }> {
  const dream = await prisma.dream.findUnique({
    where: { id: dreamId },
    select: { id: true, title: true, content: true, userId: true },
  });

  if (!dream) return { ok: false };

  await logAdminAction(actorId, 'dream.content_viewed', 'Dream', dreamId, { reason }, context);

  return { ok: true, dream };
}

export async function getSubscriptionBreakdown() {
  const [byTier, byStatus, recent] = await Promise.all([
    prisma.subscription.groupBy({ by: ['tier'], _count: { _all: true } }),
    prisma.subscription.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.subscription.findMany({
      include: { user: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
  ]);

  return {
    byTier: byTier.map((row) => ({ tier: row.tier, count: row._count._all })),
    byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
    recent,
  };
}

/** Content moderation queue placeholder — reports are not user-generatable yet. */
export async function getSystemHealth() {
  const [users, dreams, chunks, pendingDocs, failedDocs, rateLimits] = await Promise.all([
    prisma.user.count(),
    prisma.dream.count(),
    prisma.referenceChunk.count(),
    prisma.referenceDocument.count({
      where: { processingState: { in: ['UPLOADED', 'PARSING', 'CHUNKING', 'EMBEDDING'] } },
    }),
    prisma.referenceDocument.count({ where: { processingState: 'FAILED' } }),
    prisma.rateLimitEntry.count(),
  ]);

  return {
    counts: { users, dreams, chunks, pendingDocs, failedDocs, rateLimits },
    nodeVersion: process.version,
    environment: process.env.NODE_ENV ?? 'development',
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
  };
}
