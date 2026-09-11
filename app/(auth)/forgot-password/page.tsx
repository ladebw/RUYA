import type { Metadata } from 'next';
import Link from 'next/link';

import { ForgotPasswordForm } from '@/features/auth/components/password-forms';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Reset password' };

export default async function ForgotPasswordPage() {
  const { t } = await getLocaleContext();

  return (
    <div className="animate-ruya-rise">
      <h1 className="ruya-serif text-title text-foreground">{t('auth.resetTitle')}</h1>
      <p className="mt-2 text-small text-muted">{t('auth.resetSubtitle')}</p>

      <div className="mt-6">
        <ForgotPasswordForm />
      </div>

      <p className="mt-6 text-center text-small text-muted">
        <Link
          href="/login"
          className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('auth.signIn')}
        </Link>
      </p>
    </div>
  );
}
