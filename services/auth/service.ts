import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { hashPassword, verifyPassword } from '@/services/auth/password';
import { consumeAuthToken, issueAuthToken } from '@/services/auth/tokens';
import {
  appUrl,
  passwordResetEmail,
  sendEmail,
  verifyEmailText,
} from '@/services/email/service';
import { trackEvent } from '@/services/analytics/events';
import type { Locale } from '@/lib/i18n/config';

export type AuthServiceError =
  | 'emailTaken'
  | 'invalidCredentials'
  | 'invalidToken'
  | 'weakPassword'
  | 'registrationDisabled'
  | 'notFound';

export type AuthResult<T> = { ok: true; data: T } | { ok: false; error: AuthServiceError };

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  locale?: Locale;
}

/**
 * Create an account.
 *
 * Also provisions the rows every new user needs (notification preferences and
 * a FREE subscription) inside one transaction, so the rest of the app never
 * has to handle their absence.
 */
export async function registerUser(
  input: RegisterUserInput,
): Promise<AuthResult<{ userId: string }>> {
  const env = getServerEnv();

  const registrationEnabled = await isRegistrationEnabled();
  if (!registrationEnabled) return { ok: false, error: 'registrationDisabled' };

  const email = input.email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { ok: false, error: 'emailTaken' };

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      passwordHash,
      locale: input.locale ?? 'en',
      notifPreference: { create: {} },
      subscription: {
        create: {
          tier: 'FREE',
          status: 'ACTIVE',
          provider: env.STRIPE_SECRET_KEY ? 'stripe' : null,
        },
      },
    },
    select: { id: true, email: true, name: true },
  });

  await trackEvent('signup_completed', { userId: user.id, props: { locale: input.locale ?? 'en' } });

  // Email verification is architectural: the token is issued and mailed, but
  // the account is usable immediately so the product never blocks on SMTP.
  const verification = await issueAuthToken(user.id, 'EMAIL_VERIFICATION');
  await sendEmail({
    to: user.email,
    subject: 'Confirm your RUYA email address',
    text: verifyEmailText(appUrl(`/verify-email?token=${verification.token}`)),
  });

  return { ok: true, data: { userId: user.id } };
}

export async function authenticateWithPassword(
  email: string,
  password: string,
): Promise<AuthResult<{ userId: string }>> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, passwordHash: true, status: true },
  });

  if (!user || user.status !== 'ACTIVE') return { ok: false, error: 'invalidCredentials' };

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return { ok: false, error: 'invalidCredentials' };

  return { ok: true, data: { userId: user.id } };
}

/**
 * Always resolves successfully so the endpoint cannot be used to discover which
 * email addresses have accounts.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, name: true, status: true },
  });

  if (!user || user.status === 'DELETED') return;

  const token = await issueAuthToken(user.id, 'PASSWORD_RESET');

  await sendEmail({
    to: user.email,
    subject: 'Reset your RUYA password',
    text: passwordResetEmail(appUrl(`/reset-password?token=${token.token}`)),
  });
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<AuthResult<{ userId: string }>> {
  const consumed = await consumeAuthToken(token, 'PASSWORD_RESET');
  if (!consumed) return { ok: false, error: 'invalidToken' };

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: consumed.userId }, data: { passwordHash } }),
    // Every existing session token stays valid until it expires; the JWT holds
    // no password material, so forcing a global sign-out is not required.
    prisma.session.deleteMany({ where: { userId: consumed.userId } }),
  ]);

  return { ok: true, data: { userId: consumed.userId } };
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<AuthResult<{ userId: string }>> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) return { ok: false, error: 'notFound' };

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) return { ok: false, error: 'invalidCredentials' };

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  return { ok: true, data: { userId } };
}

export async function requestEmailVerification(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerified: true },
  });

  if (!user || user.emailVerified) return;

  const token = await issueAuthToken(user.id, 'EMAIL_VERIFICATION');
  await sendEmail({
    to: user.email,
    subject: 'Confirm your RUYA email address',
    text: verifyEmailText(appUrl(`/verify-email?token=${token.token}`)),
  });
}

export async function verifyEmail(token: string): Promise<AuthResult<{ userId: string }>> {
  const consumed = await consumeAuthToken(token, 'EMAIL_VERIFICATION');
  if (!consumed) return { ok: false, error: 'invalidToken' };

  await prisma.user.update({
    where: { id: consumed.userId },
    data: { emailVerified: new Date() },
  });

  return { ok: true, data: { userId: consumed.userId } };
}

/**
 * Registration can be switched off from /admin/settings without a deploy.
 */
export async function isRegistrationEnabled(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({ where: { key: 'registrationEnabled' } });
  if (!setting) return true;
  return setting.value === true || setting.value === 'true';
}

export async function isMaintenanceMode(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({ where: { key: 'maintenanceMode' } });
  if (!setting) return false;
  return setting.value === true || setting.value === 'true';
}
