import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Access denied' };

export default async function ForbiddenPage() {
  const { t } = await getLocaleContext();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6">
      <Logo href="/" size="lg" />

      <Card variant="elevated" padding="lg" className="mt-8 w-full max-w-md text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-warning/35 bg-warning-soft text-warning">
          <ShieldAlert className="size-5" aria-hidden="true" />
        </span>
        <h1 className="ruya-serif mt-4 text-heading text-foreground">{t('errors.forbiddenTitle')}</h1>
        <p className="mt-2 text-small text-muted">{t('errors.forbiddenBody')}</p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href="/interpret">{t('errors.goHome')}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/profile">{t('profile.title')}</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
