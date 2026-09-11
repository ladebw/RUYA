'use client';

import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/logo';

/**
 * Last-resort boundary. Rendered without the app shell, so it must not depend
 * on providers or translations.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" dir="ltr" data-theme="day">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#FAF7F1',
          color: '#16150F',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <Logo size="lg" />

          <h1
            style={{
              marginTop: 28,
              fontSize: 26,
              fontWeight: 400,
              fontFamily: 'Georgia, "Times New Roman", serif',
            }}
          >
            Something went wrong on our side
          </h1>

          <p style={{ marginTop: 12, fontSize: 14, lineHeight: 1.6, color: '#56534A' }}>
            The error has been logged. Trying again often works.
          </p>

          {error.digest ? (
            <p style={{ marginTop: 10, fontSize: 11, color: '#6F6A5B' }}>Reference: {error.digest}</p>
          ) : null}

          <div style={{ marginTop: 24, display: 'flex', gap: 8, justifyContent: 'center' }}>
            <Button type="button" onClick={reset}>
              Try again
            </Button>
            <Button asChild variant="secondary">
              {/*
                A full document reload is the only safe escape from a root-level
                failure, so a plain anchor is correct here rather than <Link>.
              */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/">Go home</a>
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
