'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useT } from '@/features/i18n/i18n-provider';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  useEffect(() => {
    console.error('[RUYA] admin section failed to render', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center sm:px-6">
      <Card variant="default" padding="lg" className="w-full">
        <span
          className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full border border-border bg-surface-sunken text-danger-strong"
          aria-hidden="true"
        >
          <AlertTriangle className="size-5" strokeWidth={1.6} />
        </span>

        <h1 className="ruya-serif text-heading text-foreground">{t('errors.boundaryTitle')}</h1>
        <p className="mx-auto mt-2 max-w-sm text-small text-muted">{t('errors.boundaryBody')}</p>

        {error.digest ? (
          <p className="mt-3 font-mono text-micro text-subtle">{error.digest}</p>
        ) : null}

        <div className="mt-6 flex justify-center">
          <Button type="button" onClick={reset}>
            <RefreshCw className="size-4" aria-hidden="true" />
            {t('common.retry')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
