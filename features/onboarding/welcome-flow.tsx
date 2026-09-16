'use client';

import { ArrowRight, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Logo } from '@/components/brand/logo';
import { useT } from '@/features/i18n/i18n-provider';
import { persistLocaleCookie } from '@/features/i18n/i18n-provider';
import { updateOnboardingAction } from '@/features/settings/actions';
import { ORDERED_LOCALES, type Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';

const TOTAL_STEPS = 3;

/**
 * Welcome.
 *
 * Three screens, none of which ask the reader to configure anything about how
 * they want to be read to. Language is asked because RUYA cannot guess it
 * safely; the acknowledgement is asked because privacy matters. Everything the
 * old onboarding collected — goals, interpretation style, dream habits — has
 * been removed, because none of it was needed before experiencing the product.
 */
export function WelcomeFlow({ initialLocale }: { initialLocale: Locale }) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [step, setStep] = useState(1);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [acknowledged, setAcknowledged] = useState(false);

  const finish = useCallback(() => {
    startTransition(async () => {
      await updateOnboardingAction({ step: TOTAL_STEPS, locale, completed: true });
      router.push('/interpret');
    });
  }, [locale, router]);

  const chooseLanguage = (next: Locale) => {
    setLocale(next);
    persistLocaleCookie(next);
    startTransition(async () => {
      await updateOnboardingAction({ step: 2, locale: next });
    });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="ruya-safe-top">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between px-5 sm:px-6">
          <Logo href="/" size="sm" />
          <div className="flex gap-1.5" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={TOTAL_STEPS}>
            {Array.from({ length: TOTAL_STEPS }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  'h-1 w-6 rounded-full transition-colors duration-300',
                  index < step ? 'bg-accent' : 'bg-border',
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-6">
        <div className="w-full max-w-xl">
          <div key={step} className="animate-ruya-rise">
            {/* 1 — What RUYA is */}
            {step === 1 ? (
              <>
                <h1 className="ruya-serif text-display text-foreground">
                  {t('onboarding.welcomeTitle')}
                </h1>
                <p className="mt-5 text-subheading leading-relaxed text-muted">
                  {t('welcome.body')}
                </p>

                <ul className="mt-8 space-y-3">
                  {['welcome.point1', 'welcome.point2', 'welcome.point3'].map((key) => (
                    <li key={key} className="flex gap-3 text-body text-muted">
                      <Check className="mt-1 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
                      {t(key)}
                    </li>
                  ))}
                </ul>

                <Button size="lg" className="mt-9 w-full sm:w-auto" onClick={() => setStep(2)}>
                  {t('common.continue')}
                  <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </Button>
              </>
            ) : null}

            {/* 2 — Language */}
            {step === 2 ? (
              <>
                <h1 className="ruya-serif text-title text-foreground">
                  {t('onboarding.languageTitle')}
                </h1>
                <p className="mt-3 text-body text-muted">{t('onboarding.languageBody')}</p>

                <div className="mt-7 grid gap-2 sm:grid-cols-3">
                  {ORDERED_LOCALES.map((entry) => (
                    <button
                      key={entry.code}
                      type="button"
                      onClick={() => chooseLanguage(entry.code)}
                      aria-pressed={locale === entry.code}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-ruya border px-4 py-3.5 text-start transition-colors',
                        locale === entry.code
                          ? 'border-accent bg-accent-soft text-accent-strong'
                          : 'border-border bg-surface text-foreground hover:border-border-strong',
                      )}
                    >
                      <span>
                        <span className="block text-body font-medium">{entry.label}</span>
                        <span className="block text-[0.6875rem] text-subtle">
                          {entry.direction.toUpperCase()}
                        </span>
                      </span>
                      {locale === entry.code ? <Check className="size-4" aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>

                <Button size="lg" className="mt-9 w-full sm:w-auto" onClick={() => setStep(3)}>
                  {t('common.continue')}
                  <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </Button>
              </>
            ) : null}

            {/* 3 — Privacy, then in */}
            {step === 3 ? (
              <>
                <h1 className="ruya-serif text-title text-foreground">
                  {t('onboarding.privacyTitle')}
                </h1>
                <p className="mt-3 text-body text-muted">{t('onboarding.privacyBody')}</p>

                <ul className="mt-7 space-y-3">
                  {[
                    'onboarding.privacyPoint1',
                    'onboarding.privacyPoint2',
                    'onboarding.privacyPoint3',
                    'onboarding.privacyPoint4',
                  ].map((key) => (
                    <li key={key} className="flex gap-3 text-small text-muted">
                      <Check className="mt-1 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
                      {t(key)}
                    </li>
                  ))}
                </ul>

                <label className="mt-7 flex cursor-pointer items-start gap-3 text-small text-muted">
                  <Checkbox
                    checked={acknowledged}
                    onCheckedChange={(value) => setAcknowledged(value === true)}
                    className="mt-0.5"
                  />
                  {t('auth.agreeToTerms')}
                </label>

                <Button
                  size="lg"
                  className="mt-7 w-full sm:w-auto"
                  disabled={!acknowledged}
                  loading={pending}
                  onClick={finish}
                >
                  {t('welcome.enter')}
                  <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </Button>
              </>
            ) : null}

            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((value) => Math.max(1, value - 1))}
                className="mt-6 text-small text-subtle underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
              >
                {t('common.back')}
              </button>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
