'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/config';
import { isThemeMode, type ThemeMode } from '@/lib/theme';
import { serializeThemePreference } from '@/lib/theme/preference-map';
import { getCurrentUser } from '@/services/auth/session';
import {
  deleteAccount,
  exportAccount,
  updateOnboarding,
  updateProfile,
  updateThemePreference,
} from '@/services/users/service';
import type { FormState } from '@/features/auth/form-state';

/**
 * Profile actions.
 *
 * Trimmed to what the simplified Profile screen actually offers: appearance,
 * language, onboarding completion, export and account deletion. The previous
 * notification, AI-personalisation and interpretation-style actions were
 * removed along with the screens that used them — those controls no longer
 * exist for the reader to change.
 */

/** Persist the appearance chosen in Profile → Appearance. */
export async function updateThemePreferenceAction(
  mode: ThemeMode,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };
  if (!isThemeMode(mode)) return { ok: false, error: 'auth.errors.generic' };

  // Stored as the light/dark token set it corresponds to — see preference-map.
  await updateThemePreference(user.id, serializeThemePreference(mode));
  revalidatePath('/profile');
  return { ok: true };
}

/** Persist the language choice in both the account and the cookie. */
export async function updateLanguageAction(
  locale: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isLocale(locale)) return { ok: false, error: 'auth.errors.generic' };

  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });

  const user = await getCurrentUser();
  if (user) await updateProfile(user.id, { locale });

  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Completion of the three-screen welcome. */
export async function updateOnboardingAction(input: {
  step?: number;
  locale?: string;
  completed?: boolean;
}): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  await updateOnboarding(user.id, {
    step: input.step,
    completed: input.completed,
    locale: isLocale(input.locale) ? input.locale : undefined,
  });

  if (input.locale && isLocale(input.locale)) {
    const store = await cookies();
    store.set(LOCALE_COOKIE, input.locale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
  }

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function exportDataAction(): Promise<{ ok: boolean; payload?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const data = await exportAccount(user.id);
  if (!data) return { ok: false, error: 'auth.errors.generic' };

  revalidatePath('/profile');
  return { ok: true, payload: JSON.stringify(data, null, 2) };
}

export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const confirmation = String(formData.get('confirmation') ?? '');
  const result = await deleteAccount(user.id, confirmation);

  if (!result.ok) {
    return {
      ok: false,
      error: 'auth.errors.generic',
      fieldErrors:
        result.reason === 'confirmation_mismatch'
          ? { confirmation: 'settings.deleteAccountConfirm' }
          : undefined,
    };
  }

  return { ok: true, data: { next: '/?deleted=1' } };
}
