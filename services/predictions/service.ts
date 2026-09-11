import type { PredictionOutcomeStatus, Prisma } from '@prisma/client';

import { prisma } from '@/db/client';
import { trackEvent } from '@/services/analytics/events';

export interface PredictionInput {
  statement: string;
  category: string;
  confidence: number;
  targetDate: Date;
  notes?: string | null;
}

export interface PredictionStats {
  total: number;
  accurate: number;
  partial: number;
  inaccurate: number;
  unclear: number;
  unresolved: number;
  /** Mean stated confidence across resolved predictions, 0-100. */
  averageConfidence: number;
  resolutionRate: number;
}

export async function createPrediction(userId: string, input: PredictionInput) {
  const prediction = await prisma.prediction.create({
    data: {
      userId,
      statement: input.statement,
      category: input.category,
      confidence: input.confidence,
      targetDate: input.targetDate,
      notes: input.notes ?? null,
      lockedAt: input.targetDate.getTime() <= Date.now() ? new Date() : null,
    },
  });

  await trackEvent('prediction_recorded', {
    userId,
    props: { category: input.category, confidence: input.confidence },
  });

  return prediction;
}

export async function listPredictions(
  userId: string,
  options: { outcome?: PredictionOutcomeStatus | null; limit?: number } = {},
) {
  const where: Prisma.PredictionWhereInput = { userId };
  if (options.outcome) where.outcome = options.outcome;

  return prisma.prediction.findMany({
    where,
    include: {
      outcomes: { orderBy: { recordedAt: 'desc' }, take: 10 },
      revisions: { orderBy: { editedAt: 'desc' }, take: 10 },
    },
    orderBy: { targetDate: 'desc' },
    take: Math.min(200, options.limit ?? 100),
  });
}

/**
 * A prediction becomes immutable once its target date has passed.
 *
 * Editing the statement after that point is still possible — people mistype —
 * but every change is written to `PredictionRevision` so the record can never
 * be quietly rewritten to look more accurate.
 */
export async function updatePredictionStatement(
  userId: string,
  predictionId: string,
  newStatement: string,
  reason?: string,
): Promise<{ ok: boolean; requiresAudit: boolean }> {
  const prediction = await prisma.prediction.findFirst({
    where: { id: predictionId, userId },
    select: { id: true, statement: true, targetDate: true, lockedAt: true },
  });

  if (!prediction) return { ok: false, requiresAudit: false };

  const past = prediction.targetDate.getTime() <= Date.now();
  const needsAudit = past || prediction.lockedAt !== null;

  await prisma.$transaction(async (tx) => {
    if (needsAudit) {
      await tx.predictionRevision.create({
        data: {
          predictionId,
          previousStatement: prediction.statement,
          newStatement,
          reason: reason ?? null,
        },
      });
    }

    await tx.prediction.update({
      where: { id: predictionId },
      data: {
        statement: newStatement,
        lockedAt: needsAudit ? (prediction.lockedAt ?? new Date()) : null,
      },
    });
  });

  return { ok: true, requiresAudit: needsAudit };
}

/** Record how a prediction turned out. Appends to an audit trail. */
export async function recordPredictionOutcome(
  userId: string,
  predictionId: string,
  status: PredictionOutcomeStatus,
  note?: string,
) {
  const prediction = await prisma.prediction.findFirst({
    where: { id: predictionId, userId },
    select: { id: true, targetDate: true, category: true, confidence: true },
  });

  if (!prediction) return null;

  const [outcome] = await prisma.$transaction([
    prisma.predictionOutcome.create({
      data: { predictionId, status, note: note ?? null },
    }),
    prisma.prediction.update({
      where: { id: predictionId },
      data: {
        outcome: status,
        outcomeNote: note ?? null,
        lockedAt: new Date(),
      },
    }),
  ]);

  await trackEvent('prediction_outcome_recorded', {
    userId,
    props: { status, category: prediction.category, confidence: prediction.confidence },
  });

  return outcome;
}

export async function deletePrediction(userId: string, predictionId: string): Promise<boolean> {
  const result = await prisma.prediction.deleteMany({ where: { id: predictionId, userId } });
  return result.count > 0;
}

/**
 * Objective statistics.
 *
 * Counts are reported exactly as recorded and are never weighted, filtered or
 * rounded in a way that makes outcomes look better than they are.
 */
export async function getPredictionStats(userId: string): Promise<PredictionStats> {
  const grouped = await prisma.prediction.groupBy({
    by: ['outcome'],
    where: { userId },
    _count: { _all: true },
    _avg: { confidence: true },
  });

  const counts: Record<PredictionOutcomeStatus, number> = {
    ACCURATE: 0,
    PARTIALLY_ACCURATE: 0,
    INACCURATE: 0,
    UNCLEAR: 0,
    UNRESOLVED: 0,
  };

  let confidenceSum = 0;
  let confidenceCount = 0;

  for (const row of grouped) {
    counts[row.outcome] = row._count._all;
    if (row.outcome !== 'UNRESOLVED' && row._avg.confidence !== null) {
      confidenceSum += (row._avg.confidence ?? 0) * row._count._all;
      confidenceCount += row._count._all;
    }
  }

  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const resolved = total - counts.UNRESOLVED;

  return {
    total,
    accurate: counts.ACCURATE,
    partial: counts.PARTIALLY_ACCURATE,
    inaccurate: counts.INACCURATE,
    unclear: counts.UNCLEAR,
    unresolved: counts.UNRESOLVED,
    averageConfidence: confidenceCount === 0 ? 0 : Math.round(confidenceSum / confidenceCount),
    resolutionRate: total === 0 ? 0 : Math.round((resolved / total) * 100),
  };
}

/** Predictions whose target date has passed but which are still unresolved. */
export async function getPendingResolutions(userId: string) {
  return prisma.prediction.findMany({
    where: { userId, outcome: 'UNRESOLVED', targetDate: { lte: new Date() } },
    orderBy: { targetDate: 'asc' },
    take: 20,
  });
}
