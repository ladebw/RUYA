import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { getLocaleContext } from '@/lib/i18n/server';
import { getCurrentUser } from '@/services/auth/session';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [localeContext, user] = await Promise.all([getLocaleContext(), getCurrentUser()]);

  return (
    <I18nProvider locale={localeContext.locale}>
      <div
        dir={localeContext.dir}
        lang={localeContext.locale}
        className="flex min-h-dvh flex-col bg-background"
      >
        <header className="ruya-safe-top">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
            <Logo href="/" size="sm" />
            {user ? (
              <Link
                href="/interpret"
                className="text-small text-muted underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
              >
                {localeContext.t('common.continue')}
              </Link>
            ) : null}
          </div>
        </header>

        <main id="main" className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
          <div className="w-full max-w-sm">{children}</div>
        </main>

        <footer className="ruya-safe-bottom px-4 pb-6 text-center">
          <p className="text-small text-subtle">{localeContext.t('landing.disclaimer')}</p>
        </footer>
      </div>
    </I18nProvider>
  );
}
