import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export default async function NotFound() {
  const { t } = await getLocaleContext();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo size="lg" accentDot />
      <h1 className="ruya-serif mt-8 text-title text-foreground">{t('errors.notFoundTitle')}</h1>
      <p className="mt-3 max-w-sm text-body text-muted">{t('errors.notFoundBody')}</p>

      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/interpret">{t('errors.goHome')}</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/help">{t('legal.helpTitle')}</Link>
        </Button>
      </div>
    </div>
  );
}
