import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { LoginForm } from '@/features/auth/components/login-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { getCurrentUser } from '@/services/auth/session';
import { isMaintenanceMode } from '@/services/auth/service';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [user, params, maintenance] = await Promise.all([
    getCurrentUser(),
    searchParams,
    isMaintenanceMode(),
  ]);

  if (user) {
    redirect(user.onboardingCompletedAt ? '/interpret' : '/welcome');
  }

  const { t } = await getLocaleContext();

  return (
    <div className="animate-ruya-rise">
      <h1 className="ruya-serif text-title text-foreground">{t('auth.welcomeBack')}</h1>
      <p className="mt-2 text-small text-muted">{t('auth.loginSubtitle')}</p>

      {maintenance ? (
        <p className="mt-4 rounded-ruya border border-warning/35 bg-warning-soft p-3 text-small text-warning">
          {t('settings.maintenanceBody')}
        </p>
      ) : null}

      {params.error ? (
        <p
          role="alert"
          className="mt-4 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong"
        >
          {t('auth.errors.invalidCredentials')}
        </p>
      ) : null}

      <div className="mt-6">
        <LoginForm next={params.next} />
      </div>

      <p className="mt-6 text-center text-small text-muted">
        {t('auth.newToRuya')}{' '}
        <Link
          href="/register"
          className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
        >
          {t('auth.createAccount')}
        </Link>
      </p>
    </div>
  );
}
