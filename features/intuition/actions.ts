'use server';

import { revalidatePath } from 'next/cache';

import { journalEntrySchema, predictionOutcomeSchema, predictionSchema, fieldErrors } from '@/lib/validation/schemas';
import { getCurrentUser } from '@/services/auth/session';
import { createJournalEntry, deleteJournalEntry } from '@/services/journal/service';
import {
  createPrediction,
  deletePrediction,
  recordPredictionOutcome,
  updatePredictionStatement,
} from '@/services/predictions/service';
import type { FormState } from '@/features/auth/form-state';

export async function createJournalEntryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = journalEntrySchema.safeParse({
    title: formData.get('title'),
    content: formData.get('content'),
    kind: formData.get('kind') ?? 'INTUITION',
    mood: formData.get('mood') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  await createJournalEntry(user.id, {
    title: parsed.data.title,
    content: parsed.data.content,
    kind: parsed.data.kind,
    mood: parsed.data.mood ?? null,
  });

  revalidatePath('/intuition');
  revalidatePath('/journal');
  return { ok: true };
}

export async function deleteJournalEntryAction(entryId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const deleted = await deleteJournalEntry(user.id, entryId);
  if (!deleted) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/intuition');
  revalidatePath('/journal');
  return { ok: true };
}

export async function createPredictionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = predictionSchema.safeParse({
    statement: formData.get('statement'),
    category: formData.get('category') ?? 'general',
    confidence: Number(formData.get('confidence') ?? 50),
    targetDate: formData.get('targetDate'),
    notes: formData.get('notes') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const targetDate = new Date(parsed.data.targetDate);
  if (Number.isNaN(targetDate.getTime())) {
    return { ok: false, fieldErrors: { targetDate: 'auth.errors.generic' } };
  }

  await createPrediction(user.id, {
    statement: parsed.data.statement,
    category: parsed.data.category,
    confidence: parsed.data.confidence,
    targetDate,
    notes: parsed.data.notes ?? null,
  });

  revalidatePath('/intuition/predictions');
  return { ok: true };
}

export async function recordPredictionOutcomeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const predictionId = String(formData.get('predictionId') ?? '');
  if (!predictionId) return { ok: false, error: 'auth.errors.generic' };

  const parsed = predictionOutcomeSchema.safeParse({
    status: formData.get('status'),
    note: formData.get('note') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const outcome = await recordPredictionOutcome(
    user.id,
    predictionId,
    parsed.data.status,
    parsed.data.note,
  );

  if (!outcome) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/intuition/predictions');
  return { ok: true };
}

/**
 * Post-target-date edits are permitted but audited.
 * The service writes a `PredictionRevision` row; nothing is silently rewritten.
 */
export async function updatePredictionStatementAction(
  predictionId: string,
  statement: string,
  reason: string,
): Promise<FormState & { requiresAudit?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const result = await updatePredictionStatement(user.id, predictionId, statement, reason);
  if (!result.ok) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/intuition/predictions');
  return { ok: true, requiresAudit: result.requiresAudit };
}

export async function deletePredictionAction(predictionId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const deleted = await deletePrediction(user.id, predictionId);
  if (!deleted) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/intuition/predictions');
  return { ok: true };
}
