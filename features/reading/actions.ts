'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '@/services/auth/session';
import { askFollowUp } from '@/services/reading/chat';
import { createReading, deleteReading, detectIntent } from '@/services/reading/service';
import { TOPIC_DEFINITIONS } from '@/services/reading/intent';
import { interpretDream } from '@/services/interpretation/service';
import { prisma } from '@/db/client';
import { trackEvent } from '@/services/analytics/events';
import type { Tradition } from '@prisma/client';
import type { FormState } from '@/features/auth/form-state';
import type { ReadingFormState } from '@/features/reading/reading-form-state';

/** Traditions to favour when regenerating a reading from its stored topic. */
function topicTraditions(topic: string | null): Tradition[] | undefined {
  const found = TOPIC_DEFINITIONS.find((entry) => entry.topic === topic);
  return found ? ([...found.traditions] as Tradition[]) : undefined;
}

/*
 * `ReadingFormState` and `EMPTY_READING_STATE` live in
 * `features/reading/reading-form-state.ts`. A `'use server'` module may only
 * export async functions, and the constant is a plain object.
 */

/**
 * Read whatever the reader wrote.
 *
 * There is no category, no style and no title to supply: the text is the whole
 * input. Intent detection happens inside the service, and on success the reader
 * lands on the reading itself.
 */
export async function readAction(
  _prev: ReadingFormState,
  formData: FormData,
): Promise<ReadingFormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const text = String(formData.get('text') ?? '').trim();

  if (text.length < 3) {
    return { ok: false, fieldErrors: { text: 'reading.tooShort' } };
  }

  if (text.length > 20_000) {
    return { ok: false, fieldErrors: { text: 'reading.tooLong' } };
  }

  const intent = detectIntent(text);

  const result = await createReading({
    userId: user.id,
    text,
    tier: user.tier,
    role: user.role,
    intent,
  });

  if (!result.ok || !result.readingId) {
    return { ok: false, error: 'common.somethingWentWrong' };
  }

  revalidatePath('/home');
  revalidatePath('/history');

  if (result.failure) {
    // The writing is saved; only the reading could not be generated. Sending the
    // reader to the reading page lets them retry from there rather than losing
    // what they wrote.
    redirect(`/reading/${result.readingId}?incomplete=1`);
  }

  redirect(`/reading/${result.readingId}`);
}

/** A follow-up question about a reading. */
export async function askFollowUpAction(input: {
  readingId: string;
  question: string;
}): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const question = input.question.trim();
  if (question.length === 0) return { ok: false, error: 'common.somethingWentWrong' };

  const result = await askFollowUp({
    userId: user.id,
    readingId: input.readingId,
    question,
  });

  if (!result.ok) {
    return {
      ok: false,
      error:
        result.reason === 'rate_limited'
          ? 'auth.errors.tooManyAttempts'
          : result.reason === 'reading_not_found'
            ? 'errors.forbiddenTitle'
            : 'common.somethingWentWrong',
    };
  }

  revalidatePath(`/reading/${input.readingId}`);
  return { ok: true };
}

/** Retry generation for a reading whose pipeline failed. */
export async function retryReadingAction(readingId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const stored = await prisma.dream.findFirst({
    where: { id: readingId, userId: user.id },
    select: { id: true, defaultStyle: true, intent: true },
  });

  if (!stored) return { ok: false, error: 'errors.forbiddenTitle' };

  const result = await interpretDream({
    userId: user.id,
    dreamId: stored.id,
    style: stored.defaultStyle,
    tier: user.tier,
    role: user.role,
    preferredTraditions: topicTraditions(stored.intent),
  });

  revalidatePath(`/reading/${readingId}`);
  return result.ok ? { ok: true } : { ok: false, error: 'common.somethingWentWrong' };
}

export async function deleteReadingAction(readingId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const deleted = await deleteReading(user.id, readingId);
  if (!deleted) return { ok: false, error: 'errors.forbiddenTitle' };

  await trackEvent('dream_exported', { userId: user.id, props: { surface: 'delete_reading' } });

  revalidatePath('/history');
  revalidatePath('/home');
  return { ok: true };
}
