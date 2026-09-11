'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { fieldErrors } from '@/lib/validation/schemas';
import { getCurrentUser } from '@/services/auth/session';
import { updateProfile } from '@/services/users/service';
import type { FormState } from '@/features/auth/form-state';

const accountSchema = z.object({
  name: z.string().trim().min(2, 'auth.errors.nameRequired').max(80, 'auth.errors.nameRequired'),
});

/**
 * Account details.
 *
 * Only the display name. RUYA shows initials wherever it needs to identify the
 * reader, so there is no avatar to manage — and because this action never
 * touches `image`, an existing stored value can never be cleared by submitting
 * the form.
 */
export async function updateAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = accountSchema.safeParse({ name: formData.get('name') });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  await updateProfile(user.id, { name: parsed.data.name });

  revalidatePath('/profile');
  revalidatePath('/home');
  return { ok: true };
}
