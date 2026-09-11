import type { Metadata } from 'next';
import Link from 'next/link';
import { PauseCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/brand/logo';
import { SignOutButton } from '@/features/auth/components/sign-out-button';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Account suspended' };

export default async function SuspendedPage() {
  const { t, locale, dir } = await getLocaleContext();

  return (
    <I18nProvider locale={locale}>
      <div dir={dir} lang={locale} className="flex min-h-dvh flex-col items-center justify-center px-6">
        <Logo href="/" size="lg" />

        <Card variant="elevated" padding="lg" className="mt-8 w-full max-w-md text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-danger/35 bg-danger-soft text-danger-strong">
            <PauseCircle className="size-5" aria-hidden="true" />
          </span>
          <h1 className="ruya-serif mt-4 text-heading text-foreground">
            {t('auth.errors.suspended')}
          </h1>
          <p className="mt-2 text-small text-muted">{t('errors.forbiddenBody')}</p>

          <div className="mt-6 flex flex-col items-center gap-3">
            <Button asChild variant="secondary">
              <Link href="/help">{t('profile.help')}</Link>
            </Button>
            <SignOutButton />
          </div>
        </Card>
      </div>
    </I18nProvider>
  );
}
