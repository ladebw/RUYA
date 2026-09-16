import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { verifyEmailAction } from '@/features/auth/actions';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Verify email' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ t }, params] = await Promise.all([getLocaleContext(), searchParams]);
  const token = params.token;

  const result = token ? await verifyEmailAction(token) : null;
  const success = result?.ok ?? false;

  return (
    <div className="animate-ruya-rise text-center">
      <span
        className={`mx-auto flex size-12 items-center justify-center rounded-full border ${
          success
            ? 'border-success/30 bg-success-soft text-success'
            : 'border-border bg-surface-sunken text-subtle'
        }`}
      >
        {success ? (
          <CheckCircle2 className="size-5" aria-hidden="true" />
        ) : (
          <XCircle className="size-5" aria-hidden="true" />
        )}
      </span>

      <h1 className="ruya-serif mt-5 text-title text-foreground">
        {success ? t('auth.verifySuccess') : t('auth.verifyEmailTitle')}
      </h1>

      <p className="mt-3 text-small text-muted">
        {success ? t('auth.verifyEmailBody') : t('auth.errors.invalidToken')}
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <Button asChild block>
          <Link href="/interpret">{t('nav.openApp')}</Link>
        </Button>
        {!success ? (
          <Button asChild variant="secondary" block>
            <Link href="/login">{t('auth.signIn')}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
