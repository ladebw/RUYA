import { redirect } from 'next/navigation';

import { AppHeader } from '@/features/navigation/app-header';
import { DesktopSidebar } from '@/components/layout/desktop-sidebar';
import { AccountThemeSync } from '@/features/theme/account-theme-sync';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { getLocaleContext } from '@/lib/i18n/server';
import { parseThemePreference } from '@/lib/theme/preference-map';
import { requireUser } from '@/services/auth/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // A brand-new account finishes the short welcome first.
  if (!user.onboardingCompletedAt) redirect('/welcome');

  const localeContext = await getLocaleContext();

  return (
    <I18nProvider locale={localeContext.locale}>
      <AccountThemeSync accountMode={parseThemePreference(user.themePreference)}>
        <div
          dir={localeContext.dir}
          lang={localeContext.locale}
          className="flex min-h-dvh bg-background"
        >
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[100] focus:rounded-ruya focus:bg-primary focus:px-4 focus:py-2 focus:text-small focus:text-primary-foreground"
          >
            {localeContext.t('common.continue')}
          </a>

          <DesktopSidebar isAdmin={user.role === 'ADMIN'} tier={user.tier} />

          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader
              user={{
                name: user.name,
                email: user.email,
                image: user.image,
                role: user.role,
              }}
            />

            {/*
              No bottom navigation, so no reserved strip at the foot of the
              page: the content runs to the safe area on its own.
            */}
            <main id="main" className="min-w-0 flex-1">
              {children}
            </main>
          </div>
        </div>
      </AccountThemeSync>
    </I18nProvider>
  );
}
