'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { fieldErrors } from '@/lib/validation/schemas';
import { getCurrentUser } from '@/services/auth/session';
import { updateProfile } from '@/services/users/service';
import type { FormState } from '@/features/auth/form-state';

const accountSchema = z.object({
  name: z.string().trim().min(2, 'auth.errors.nameRequired').max(80, 'auth.errors.nameRequired'),
  image: z.string().trim().url('auth.errors.invalidEmail').max(500).optional().or(z.literal('')),
});

/**
 * Account details only.
 *
 * Narrow on purpose: the consolidated Profile screen edits a name and an
 * avatar, and nothing else. Language and theme are changed through their own
 * controls, so editing a name can never quietly overwrite them.
 */
export async function updateAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = accountSchema.safeParse({
    name: formData.get('name'),
    image: formData.get('image') ?? '',
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  await updateProfile(user.id, {
    name: parsed.data.name,
    image: parsed.data.image || null,
  });

  revalidatePath('/profile');
  return { ok: true };
}
