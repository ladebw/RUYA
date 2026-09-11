import type { Metadata } from 'next';
import Link from 'next/link';

import { ResetPasswordForm } from '@/features/auth/components/password-forms';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Set a new password' };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ t }, params] = await Promise.all([getLocaleContext(), searchParams]);
  const token = params.token ?? '';

  if (!token) {
    return (
      <div className="animate-ruya-rise text-center">
        <h1 className="ruya-serif text-title text-foreground">{t('auth.resetTitle')}</h1>
        <p className="mt-3 text-small text-muted">{t('auth.errors.invalidToken')}</p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-block text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('auth.sendResetLink')}
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-ruya-rise">
      <h1 className="ruya-serif text-title text-foreground">{t('auth.resetTitle')}</h1>
      <p className="mt-2 text-small text-muted">{t('auth.resetSubtitle')}</p>

      <div className="mt-6">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
