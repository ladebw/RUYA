'use server';

import { AuthError } from 'next-auth';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { signIn, signOut } from '@/auth';
import { getServerEnv } from '@/lib/env.server';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  fieldErrors,
} from '@/lib/validation/schemas';
import {
  changePassword,
  registerUser,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from '@/services/auth/service';
import { getCurrentUser } from '@/services/auth/session';
import { trackEvent } from '@/services/analytics/events';
import { isMaintenanceMode } from '@/services/auth/service';
import type { FormState } from '@/features/auth/form-state';

const SESSION_COOKIE_NAMES = ['authjs.session-token', '__Secure-authjs.session-token'];

/**
 * "Keep me signed in" is implemented by rewriting the session cookie that
 * Auth.js just issued: persistent with a 30-day lifetime when checked, a
 * browser-session cookie when not.
 */
async function applySessionPersistence(remember: boolean): Promise<void> {
  const store = await cookies();

  for (const name of SESSION_COOKIE_NAMES) {
    const existing = store.get(name);
    if (!existing) continue;

    const secure = name.startsWith('__Secure-');
    store.set(
      name,
      existing.value,
      remember
        ? { httpOnly: true, sameSite: 'lax', path: '/', secure, maxAge: 60 * 60 * 24 * 30 }
        : { httpOnly: true, sameSite: 'lax', path: '/', secure },
    );
  }
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    remember: formData.get('remember') === 'on' || formData.get('remember') === 'true',
  });

  if (!parsed.success) {
    return { ok: false, error: 'auth.errors.invalidCredentials', fieldErrors: fieldErrors(parsed.error) };
  }

  const redirectTo = (formData.get('next') as string | null) || '/interpret';

  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      return {
        ok: false,
        error:
          code === 'CredentialsSignin'
            ? 'auth.errors.invalidCredentials'
            : 'auth.errors.generic',
      };
    }
    throw error;
  }

  await applySessionPersistence(parsed.data.remember !== false);

  const user = await getCurrentUser();
  if (user?.status === 'SUSPENDED') {
    await signOut({ redirect: false });
    return { ok: false, error: 'auth.errors.suspended' };
  }

  if (user && !user.onboardingCompletedAt) {
    redirect('/welcome');
  }

  redirect(redirectTo.startsWith('/') ? redirectTo : '/interpret');
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const terms = formData.get('acceptTerms');

  const parsed = registerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
    acceptTerms: terms === 'on' || terms === 'true' ? true : undefined,
    locale: formData.get('locale') ?? 'en',
  });

  await trackEvent('signup_started');

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const result = await registerUser({
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
    locale: parsed.data.locale,
  });

  if (!result.ok) {
    const map: Record<string, string> = {
      emailTaken: 'auth.errors.emailTaken',
      weakPassword: 'auth.errors.weakPassword',
      registrationDisabled: 'auth.errors.registrationDisabled',
      invalidCredentials: 'auth.errors.generic',
      invalidToken: 'auth.errors.generic',
      notFound: 'auth.errors.generic',
    };
    const key = map[result.error] ?? 'auth.errors.generic';
    return {
      ok: false,
      error: key,
      fieldErrors: result.error === 'emailTaken' ? { email: key } : undefined,
    };
  }

  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
  } catch {
    return { ok: true, data: { next: '/login' } };
  }

  await applySessionPersistence(true);
  redirect('/welcome');
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: '/' });
}

export async function forgotPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get('email') });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  }

  await requestPasswordReset(parsed.data.email);

  // Always the same response, so the form cannot enumerate accounts.
  return { ok: true, data: { email: parsed.data.email } };
}

export async function resetPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const result = await resetPassword(parsed.data.token, parsed.data.password);

  if (!result.ok) {
    return { ok: false, error: 'auth.errors.invalidToken' };
  }

  return { ok: true };
}

export async function changePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get('currentPassword'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const result = await changePassword(user.id, parsed.data.currentPassword, parsed.data.password);

  if (!result.ok) {
    return {
      ok: false,
      fieldErrors: { currentPassword: 'auth.errors.invalidCredentials' },
      error: 'auth.errors.invalidCredentials',
    };
  }

  return { ok: true };
}

export async function verifyEmailAction(token: string): Promise<FormState> {
  const result = await verifyEmail(token);
  return result.ok ? { ok: true } : { ok: false, error: 'auth.errors.invalidToken' };
}

/** Exposed so the login page can show a maintenance notice if enabled. */
export async function getMaintenanceState(): Promise<boolean> {
  return isMaintenanceMode();
}

export async function getAppUrl(): Promise<string> {
  return getServerEnv().APP_URL;
}
