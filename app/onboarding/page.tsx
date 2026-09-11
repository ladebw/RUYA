import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { I18nProvider } from '@/features/i18n/i18n-provider';
import { OnboardingFlow } from '@/features/onboarding/onboarding-flow';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import type { Locale } from '@/lib/i18n/config';

export const metadata: Metadata = { title: 'Welcome to RUYA' };

export default async function OnboardingPage() {
  const user = await requireUser('/onboarding');
  const { locale, dir, t } = await getLocaleContext();

  // Already finished — never show onboarding twice.
  if (user.onboardingCompletedAt) redirect('/home');

  const goals = Array.isArray(user.onboardingGoals) ? user.onboardingGoals : [];

  return (
    <I18nProvider locale={locale}>
      <div dir={dir} lang={locale}>
        <span className="sr-only">{t('onboarding.welcomeTitle')}</span>
        <OnboardingFlow
          initialLocale={locale as Locale}
          initialStyle={user.defaultInterpretationStyle}
          initialGoals={goals}
        />
      </div>
    </I18nProvider>
  );
}
