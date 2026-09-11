import { getLocaleContext } from '@/lib/i18n/server';
import { getCurrentUser } from '@/services/auth/session';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { MarketingFooter, MarketingHeader } from '@/features/marketing/marketing-chrome';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const [localeContext, user] = await Promise.all([getLocaleContext(), getCurrentUser()]);

  return (
    <I18nProvider locale={localeContext.locale}>
      {/*
        `dir` is set on the shell as well as on <html> so right-to-left layout
        is correct on the very first paint, before the client sync runs.
      */}
      <div
        dir={localeContext.dir}
        lang={localeContext.locale}
        className="flex min-h-dvh flex-col"
      >
        <MarketingHeader signedIn={Boolean(user)} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <MarketingFooter />
      </div>
    </I18nProvider>
  );
}
