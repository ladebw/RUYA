import { redirect } from 'next/navigation';

import { AppHeader } from '@/features/navigation/app-header';
import { DesktopSidebar } from '@/components/layout/desktop-sidebar';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { AccountThemeSync } from '@/features/theme/account-theme-sync';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { UsageMeter } from '@/features/subscription/usage-meter';
import { getLocaleContext } from '@/lib/i18n/server';
import { parseThemePreference } from '@/lib/theme/preference-map';
import { requireUser } from '@/services/auth/session';
import { countUnread } from '@/services/notifications/service';
import { getUsageOverview } from '@/services/usage/service';
import { getFeatureFlags } from '@/services/admin/settings';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // A brand-new account finishes onboarding first.
  if (!user.onboardingCompletedAt) redirect('/onboarding');

  const [localeContext, unreadCount, usage, flags] = await Promise.all([
    getLocaleContext(),
    countUnread(user.id),
    getUsageOverview(user.id, user.tier, user.role),
    getFeatureFlags(),
  ]);

  const shareCardsEnabled = flags.find((flag) => flag.key === 'share_cards')?.enabled ?? true;

  return (
    <I18nProvider locale={localeContext.locale}>
      <AccountThemeSync accountPreference={parseThemePreference(user.themePreference)}>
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

          <DesktopSidebar
            isAdmin={user.role === 'ADMIN'}
            tier={user.tier}
            footer={
              <UsageMeter
                used={usage.interpretations.count}
                limit={usage.interpretations.limit}
                unlimited={usage.interpretations.unlimited}
              />
            }
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader
              user={{
                name: user.name,
                email: user.email,
                image: user.image,
                role: user.role,
              }}
              unreadCount={unreadCount}
            />

            <main id="main" className="ruya-mobile-nav-offset min-w-0 flex-1 md:pb-0">
              <div data-share-cards={shareCardsEnabled ? 'on' : 'off'} className="contents">
                {children}
              </div>
            </main>
          </div>

          <MobileBottomNav />
        </div>
      </AccountThemeSync>
    </I18nProvider>
  );
}
