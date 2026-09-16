import { redirect } from 'next/navigation';

import { I18nProvider } from '@/features/i18n/i18n-provider';
import { AccountThemeSync } from '@/features/theme/account-theme-sync';
import { getLocaleContext } from '@/lib/i18n/server';
import { parseThemePreference } from '@/lib/theme/preference-map';
import { requireUser } from '@/services/auth/session';

/**
 * The focused conversation shell.
 *
 * A conversation is a mode rather than a destination: it takes the viewport and
 * shows nothing but the way back, what is being discussed, and the exchange.
 * The brand header, the sidebar and the skip link belong to the browsing shell,
 * so this group carries the same account checks and providers but none of that
 * chrome — which is also why the chat screen owns its own minimal header.
 */
export default async function ChatLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // A brand-new account finishes the short welcome first.
  if (!user.onboardingCompletedAt) redirect('/welcome');

  const localeContext = await getLocaleContext();

  return (
    <I18nProvider locale={localeContext.locale}>
      <AccountThemeSync accountMode={parseThemePreference(user.themePreference)}>
        <div dir={localeContext.dir} lang={localeContext.locale} className="bg-background">
          {children}
        </div>
      </AccountThemeSync>
    </I18nProvider>
  );
}
