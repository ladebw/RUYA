import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { RegisterForm } from '@/features/auth/components/register-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { getCurrentUser } from '@/services/auth/session';
import { isRegistrationEnabled } from '@/services/auth/service';

export const metadata: Metadata = { title: 'Create account' };

export default async function RegisterPage() {
  const [user, registrationEnabled] = await Promise.all([getCurrentUser(), isRegistrationEnabled()]);

  if (user) {
    redirect(user.onboardingCompletedAt ? '/interpret' : '/welcome');
  }

  const { t, locale } = await getLocaleContext();

  if (!registrationEnabled) {
    return (
      <div className="animate-ruya-rise text-center">
        <h1 className="ruya-serif text-title text-foreground">{t('auth.createAccountTitle')}</h1>
        <p className="mt-3 text-small text-muted">{t('auth.errors.registrationDisabled')}</p>
        <Link
          href="/login"
          className="mt-6 inline-block text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('auth.signIn')}
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-ruya-rise">
      <h1 className="ruya-serif text-title text-foreground">{t('auth.createAccountTitle')}</h1>
      <p className="mt-2 text-small text-muted">{t('auth.createAccountSubtitle')}</p>

      <div className="mt-6">
        <RegisterForm locale={locale} />
      </div>

      <p className="mt-6 text-center text-small text-muted">
        {t('auth.alreadyHaveAccount')}{' '}
        <Link
          href="/login"
          className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
        >
          {t('auth.signIn')}
        </Link>
      </p>
    </div>
  );
}
