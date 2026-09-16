'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Route-level error boundary.
 * A failure in one section never takes down the whole application.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Errors are logged without any dream content.
    console.error('[RUYA] route error', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-lg items-center px-4">
      <Card variant="elevated" padding="lg" className="w-full text-center">
        <h1 className="ruya-serif text-heading text-foreground">This section failed to load</h1>
        <p className="mt-2 text-small text-muted">
          The rest of RUYA still works. You can retry this part.
        </p>
        {error.digest ? (
          <p className="mt-3 text-[0.6875rem] text-subtle">Reference: {error.digest}</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Button asChild variant="secondary">
            <Link href="/interpret">Go home</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
