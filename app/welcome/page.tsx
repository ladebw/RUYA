import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { I18nProvider } from '@/features/i18n/i18n-provider';
import { WelcomeFlow } from '@/features/onboarding/welcome-flow';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import type { Locale } from '@/lib/i18n/config';

export const metadata: Metadata = { title: 'Welcome' };

export default async function WelcomePage() {
  const user = await requireUser('/welcome');
  const { locale, dir } = await getLocaleContext();

  if (user.onboardingCompletedAt) redirect('/interpret');

  return (
    <I18nProvider locale={locale}>
      <div dir={dir} lang={locale}>
        <WelcomeFlow initialLocale={locale as Locale} />
      </div>
    </I18nProvider>
  );
}
