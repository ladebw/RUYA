import type { Metadata } from 'next';
import Link from 'next/link';
import { CloudOff, PenLine } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };

/**
 * Offline shell served by the service worker.
 *
 * Cloud interpretation genuinely requires a connection, and RUYA says so rather
 * than pretending otherwise — but local drafting still works.
 */
export default async function OfflinePage() {
  const { t } = await getLocaleContext();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo size="lg" />

      <Card variant="elevated" padding="lg" className="mt-8 w-full max-w-md">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-border bg-surface-sunken text-subtle">
          <CloudOff className="size-5" aria-hidden="true" />
        </span>

        <h1 className="ruya-serif mt-4 text-heading text-foreground">{t('errors.offlineTitle')}</h1>
        <p className="mt-2 text-small text-muted">{t('errors.offlineBody')}</p>

        <p className="mt-4 rounded-ruya border border-border bg-surface-sunken p-3 text-[0.6875rem] leading-relaxed text-subtle">
          {t('common.offlineDetail')}
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href="/interpret">
              <PenLine className="size-4" aria-hidden="true" />
              {t('interpret.saveDraft')}
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/dreams">{t('nav.dreams')}</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
