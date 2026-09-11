'use server';

import { revalidatePath } from 'next/cache';

import { dreamCreateSchema, dreamUpdateSchema, fieldErrors } from '@/lib/validation/schemas';
import { getCurrentUser } from '@/services/auth/session';
import { trackEvent } from '@/services/analytics/events';
import {
  createDreamWithEntities,
  deleteDream,
  deleteInterpretations,
  duplicateDream,
  updateDream,
} from '@/services/dreams/service';
import { interpretDream } from '@/services/interpretation/service';
import { refreshInsights } from '@/services/insights/service';
import { incrementUsage } from '@/services/usage/service';
import type { FormState } from '@/features/auth/form-state';

export interface CreateDreamResult extends FormState {
  dreamId?: string;
  reason?: string;
}

/**
 * Create a dream and (by default) interpret it.
 *
 * All identity comes from the server session; no user id is ever read from the
 * client payload.
 */
export async function createDreamAction(
  _prev: CreateDreamResult,
  formData: FormData,
): Promise<CreateDreamResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const interpret = formData.get('interpret') !== 'false';

  const parsed = dreamCreateSchema.safeParse({
    title: formData.get('title') ?? '',
    content: formData.get('content'),
    style: formData.get('style') ?? 'BALANCED',
    source: formData.get('source') ?? 'TEXT',
    language: user.locale,
    interpret,
    dreamDate: formData.get('dreamDate') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const { dream, entities } = await createDreamWithEntities(user.id, {
    title: parsed.data.title,
    content: parsed.data.content,
    style: parsed.data.style,
    source: parsed.data.source,
    language: parsed.data.language,
    dreamDate: parsed.data.dreamDate ? new Date(parsed.data.dreamDate) : new Date(),
  });

  await incrementUsage(user.id, 'DREAM_CREATED');

  await trackEvent('dream_created', {
    userId: user.id,
    props: {
      source: parsed.data.source,
      wordCount: entities.wordCount,
      symbols: entities.symbols.length,
      interpreted: interpret,
    },
  });

  if (!interpret) {
    await trackEvent('interpretation_style_selected', {
      userId: user.id,
      props: { style: parsed.data.style, applied: false },
    });
    revalidatePath('/dreams');
    revalidatePath('/home');
    return { ok: true, dreamId: dream.id };
  }

  const result = await interpretDream({
    userId: user.id,
    dreamId: dream.id,
    style: parsed.data.style,
    tier: user.tier,
    role: user.role,
    source: parsed.data.source,
  });

  // Insights and relations are recomputed lazily; failures must not lose the dream.
  try {
    await refreshInsights(user.id);
  } catch {
    /* insights are derived data */
  }

  revalidatePath('/dreams');
  revalidatePath('/home');
  revalidatePath('/insights');

  if (!result.ok) {
    return {
      ok: true,
      dreamId: dream.id,
      reason: result.reason,
      error:
        result.reason === 'limit_reached'
          ? 'subscription.limitReachedTitle'
          : result.reason === 'rate_limited'
            ? 'auth.errors.tooManyAttempts'
            : result.reason === 'maintenance'
              ? 'settings.maintenance'
              : 'common.somethingWentWrong',
    };
  }

  return { ok: true, dreamId: dream.id };
}

/** Interpret an existing dream, or re-interpret it with a different style. */
export async function interpretDreamAction(
  dreamId: string,
  style: 'BALANCED' | 'TRADITIONAL' | 'PSYCHOLOGICAL' | 'JUNGIAN' | 'SYMBOLIC',
): Promise<FormState & { reason?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const result = await interpretDream({
    userId: user.id,
    dreamId,
    style,
    tier: user.tier,
    role: user.role,
  });

  revalidatePath(`/dreams/${dreamId}`);

  if (!result.ok) {
    return {
      ok: false,
      reason: result.reason,
      error:
        result.reason === 'limit_reached'
          ? 'subscription.limitReachedTitle'
          : result.reason === 'rate_limited'
            ? 'auth.errors.tooManyAttempts'
            : 'common.somethingWentWrong',
    };
  }

  try {
    await refreshInsights(user.id);
  } catch {
    /* derived data */
  }

  return { ok: true };
}

export async function updateDreamAction(
  dreamId: string,
  input: Record<string, unknown>,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = dreamUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const { updated } = await updateDream(user.id, dreamId, {
    ...parsed.data,
    dreamDate: parsed.data.dreamDate ? new Date(parsed.data.dreamDate) : undefined,
  });

  if (!updated) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath(`/dreams/${dreamId}`);
  revalidatePath('/dreams');
  return { ok: true };
}

export async function toggleFavoriteAction(dreamId: string, favorite: boolean): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const { updated } = await updateDream(user.id, dreamId, { isFavorite: favorite });
  if (!updated) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/dreams');
  revalidatePath(`/dreams/${dreamId}`);
  return { ok: true };
}

export async function deleteDreamAction(dreamId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const deleted = await deleteDream(user.id, dreamId);
  if (!deleted) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/dreams');
  revalidatePath('/home');
  return { ok: true };
}

export async function deleteInterpretationAction(dreamId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const removed = await deleteInterpretations(user.id, dreamId);
  if (removed === 0) return { ok: false, error: 'common.somethingWentWrong' };

  revalidatePath(`/dreams/${dreamId}`);
  revalidatePath('/dreams');
  return { ok: true };
}

export async function duplicateDreamAction(dreamId: string): Promise<FormState & { dreamId?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const newId = await duplicateDream(user.id, dreamId);
  if (!newId) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/dreams');
  return { ok: true, dreamId: newId };
}

export async function saveDreamNotesAction(dreamId: string, notes: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const { updated } = await updateDream(user.id, dreamId, { notes });
  if (!updated) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath(`/dreams/${dreamId}`);
  return { ok: true };
}
