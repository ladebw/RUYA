'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import {
  appSettingSchema,
  fieldErrors,
  notificationPreferenceSchema,
  privacySettingsSchema,
  profileSchema,
} from '@/lib/validation/schemas';
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/config';
import type { ThemePreference } from '@/lib/theme';
import { getCurrentUser } from '@/services/auth/session';
import {
  clearUserMemory,
  deleteAccount,
  exportAccount,
  updateOnboarding,
  updatePrivacySettings,
  updateProfile,
  updateThemePreference,
} from '@/services/users/service';
import { updateNotificationPreferences } from '@/services/notifications/service';
import { getFeatureFlags, setSetting, type SettingKey } from '@/services/admin/settings';
import type { FormState } from '@/features/auth/form-state';

const THEME_VALUES: ThemePreference[] = ['automatic', 'dawn', 'day', 'dusk', 'night'];

/** Persist the atmosphere preference chosen in Profile → Appearance. */
export async function updateThemePreferenceAction(
  preference: ThemePreference,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };
  if (!THEME_VALUES.includes(preference)) return { ok: false, error: 'auth.errors.generic' };

  const column = preference.toUpperCase() as 'AUTOMATIC' | 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT';
  await updateThemePreference(user.id, column);
  revalidatePath('/profile/appearance');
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

export async function updateProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const theme = String(formData.get('themePreference') ?? 'AUTOMATIC').toUpperCase();

  const parsed = profileSchema.safeParse({
    name: formData.get('name'),
    image: formData.get('image') ?? '',
    locale: formData.get('locale') ?? 'en',
    timezone: formData.get('timezone') ?? 'UTC',
    themePreference: THEME_VALUES.includes(theme.toLowerCase() as ThemePreference)
      ? theme
      : 'AUTOMATIC',
    defaultInterpretationStyle: formData.get('defaultInterpretationStyle') ?? 'BALANCED',
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  await updateProfile(user.id, {
    name: parsed.data.name,
    image: parsed.data.image || null,
    locale: parsed.data.locale,
    timezone: parsed.data.timezone,
    themePreference: parsed.data.themePreference,
    defaultInterpretationStyle: parsed.data.defaultInterpretationStyle,
  });

  const store = await cookies();
  store.set(LOCALE_COOKIE, parsed.data.locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });

  revalidatePath('/profile');
  revalidatePath('/profile/edit');
  return { ok: true };
}

export async function updatePrivacySettingsAction(formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = privacySettingsSchema.safeParse({
    aiPersonalizationEnabled: formData.get('aiPersonalizationEnabled') === 'on',
    aiMemoryEnabled: formData.get('aiMemoryEnabled') === 'on',
    analyticsOptOut: formData.get('analyticsOptOut') === 'on',
    shareCardsEnabled: formData.get('shareCardsEnabled') === 'on',
  });

  if (!parsed.success) return { ok: false, error: 'auth.errors.generic' };

  await updatePrivacySettings(user.id, parsed.data);
  revalidatePath('/profile/privacy');
  revalidatePath('/settings/privacy');
  return { ok: true };
}

export async function updateNotificationPreferencesAction(formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const flags = await getFeatureFlags();
  const remindersAvailable =
    flags.find((flag) => flag.key === 'dream_reminders')?.enabled ?? true;

  const parsed = notificationPreferenceSchema.safeParse({
    dreamReminderEnabled: remindersAvailable && formData.get('dreamReminderEnabled') === 'on',
    dreamReminderTime: formData.get('dreamReminderTime') ?? '07:30',
    weeklyInsightEnabled: formData.get('weeklyInsightEnabled') === 'on',
    recurringPatternEnabled: formData.get('recurringPatternEnabled') === 'on',
    newReferenceEnabled: formData.get('newReferenceEnabled') === 'on',
    subscriptionEnabled: formData.get('subscriptionEnabled') === 'on',
    channelInApp: true,
    channelEmail: formData.get('channelEmail') === 'on',
    channelPush: formData.get('channelPush') === 'on',
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  await updateNotificationPreferences(user.id, parsed.data);
  revalidatePath('/settings/notifications');
  return { ok: true };
}

export async function clearMemoryAction(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  await clearUserMemory(user.id);
  revalidatePath('/settings/privacy');
  revalidatePath('/insights');
  return { ok: true };
}

export async function exportDataAction(): Promise<{ ok: boolean; payload?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const data = await exportAccount(user.id);
  if (!data) return { ok: false, error: 'auth.errors.generic' };

  revalidatePath('/settings/data');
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
        result.reason === 'confirmation_mismatch' ? { confirmation: 'settings.deleteAccountConfirm' } : undefined,
    };
  }

  return { ok: true, data: { next: '/?deleted=1' } };
}

export async function updateDreamPreferencesAction(formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  await updateProfile(user.id, {
    defaultInterpretationStyle: String(
      formData.get('defaultInterpretationStyle') ?? 'BALANCED',
    ) as 'BALANCED' | 'TRADITIONAL' | 'PSYCHOLOGICAL' | 'JUNGIAN' | 'SYMBOLIC',
  });

  revalidatePath('/settings/dreams');
  return { ok: true };
}

export async function updateOnboardingAction(input: {
  step?: number;
  goals?: string[];
  answers?: Record<string, unknown>;
  defaultInterpretationStyle?: string;
  locale?: string;
  completed?: boolean;
}): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  await updateOnboarding(user.id, {
    step: input.step,
    goals: input.goals,
    answers: input.answers,
    completed: input.completed,
    defaultInterpretationStyle: input.defaultInterpretationStyle as
      | 'BALANCED'
      | 'TRADITIONAL'
      | 'PSYCHOLOGICAL'
      | 'JUNGIAN'
      | 'SYMBOLIC'
      | undefined,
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

/** Admin-only app setting write, validated and audited by the caller. */
export async function updateAppSettingAction(key: string, value: unknown): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || user.role !== 'ADMIN') return { ok: false, error: 'errors.forbiddenTitle' };

  const parsed = appSettingSchema.safeParse({ key, value });
  if (!parsed.success) return { ok: false, error: 'auth.errors.generic' };

  await setSetting(parsed.data.key as SettingKey, parsed.data.value);
  revalidatePath('/admin/settings');
  return { ok: true };
}
