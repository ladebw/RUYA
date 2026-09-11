'use client';

import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Logo } from '@/components/brand/logo';
import { useT } from '@/features/i18n/i18n-provider';
import { updateOnboardingAction } from '@/features/settings/actions';
import { persistLocaleCookie } from '@/features/i18n/i18n-provider';
import { ORDERED_LOCALES, type Locale } from '@/lib/i18n/config';
import { TIME_THEME_PERIODS } from '@/lib/theme';
import { cn } from '@/lib/utils';

const GOALS = [
  'onboarding.goalUnderstand',
  'onboarding.goalJournal',
  'onboarding.goalPatterns',
  'onboarding.goalSymbols',
  'onboarding.goalSpiritual',
  'onboarding.goalGrowth',
  'onboarding.goalCuriosity',
];

const STYLES = ['BALANCED', 'TRADITIONAL', 'PSYCHOLOGICAL', 'JUNGIAN', 'SYMBOLIC'] as const;

const TOTAL_STEPS = 7;

export interface OnboardingFlowProps {
  initialLocale: Locale;
  initialStyle: string;
  initialGoals: string[];
}

/**
 * Six onboarding screens plus a finish step.
 *
 * Answers are persisted as the user moves forward, so an interrupted
 * onboarding resumes where it stopped rather than restarting.
 */
export function OnboardingFlow({
  initialLocale,
  initialStyle,
  initialGoals,
}: OnboardingFlowProps) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [step, setStep] = useState(1);
  const [goals, setGoals] = useState<string[]>(initialGoals);
  const [style, setStyle] = useState<string>(initialStyle);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [reminders, setReminders] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const persist = useCallback(
    (options: { completed?: boolean; nextStep?: number; locale?: Locale }) => {
      startTransition(async () => {
        await updateOnboardingAction({
          step: options.nextStep ?? step,
          goals,
          answers,
          defaultInterpretationStyle: style,
          locale: options.locale ?? locale,
          completed: options.completed,
        });
      });
    },
    [answers, goals, locale, step, style],
  );

  const goNext = () => {
    const next = Math.min(TOTAL_STEPS, step + 1);
    setStep(next);
    persist({ nextStep: next });
  };

  const goBack = () => setStep((value) => Math.max(1, value - 1));

  const finish = () => {
    persist({ completed: true });
    router.push('/interpret');
  };

  const toggleGoal = (goalKey: string) => {
    setGoals((previous) =>
      previous.includes(goalKey) ? previous.filter((item) => item !== goalKey) : [...previous, goalKey],
    );
  };

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Progress --------------------------------------------------------- */}
      <header className="ruya-safe-top sticky top-0 z-30 border-b border-border bg-chrome backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo href="/" size="sm" />
          <p className="text-small tabular-nums text-subtle">
            {t('onboarding.step', { current: step, total: TOTAL_STEPS })}
          </p>
        </div>
        <div className="mx-auto w-full max-w-2xl px-4 pb-3 sm:px-6">
          <div className="flex gap-1" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={TOTAL_STEPS}>
            {Array.from({ length: TOTAL_STEPS }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  'h-1 flex-1 rounded-full transition-colors duration-300',
                  index < step ? 'bg-accent' : 'bg-border',
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-2xl">
          <div key={step} className="animate-ruya-rise">
            {/* 1 — Welcome -------------------------------------------------- */}
            {step === 1 ? (
              <Screen title={t('onboarding.welcomeTitle')} body={t('onboarding.welcomeBody')}>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {(['dawn', 'dusk', 'night'] as const).map((theme) => (
                    <Card key={theme} variant="sunken" padding="sm">
                      <p className="text-small font-medium text-foreground">
                        {TIME_THEME_PERIODS[theme].label}
                      </p>
                      <p className="mt-1 text-[0.6875rem] text-subtle">
                        {TIME_THEME_PERIODS[theme].description}
                      </p>
                    </Card>
                  ))}
                </div>
                <p className="mt-4 text-small text-muted">{t('theme.sectionDescription')}</p>
              </Screen>
            ) : null}

            {/* 2 — Goals ---------------------------------------------------- */}
            {step === 2 ? (
              <Screen title={t('onboarding.goalsTitle')} body={t('onboarding.goalsBody')}>
                <div className="mt-5 flex flex-wrap gap-2">
                  {GOALS.map((goalKey) => {
                    const active = goals.includes(goalKey);
                    return (
                      <button
                        key={goalKey}
                        type="button"
                        onClick={() => toggleGoal(goalKey)}
                        aria-pressed={active}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Chip label={t(goalKey)} active={active} icon={active ? Check : undefined} />
                      </button>
                    );
                  })}
                </div>
              </Screen>
            ) : null}

            {/* 3 — Interpretation preferences ------------------------------- */}
            {step === 3 ? (
              <Screen
                title={t('onboarding.preferencesTitle')}
                body={t('onboarding.preferencesBody')}
              >
                <div className="mt-5 space-y-2">
                  {STYLES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStyle(option)}
                      aria-pressed={style === option}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-ruya border px-4 py-3 text-start transition-colors',
                        style === option
                          ? 'border-accent bg-accent-soft text-accent-strong'
                          : 'border-border bg-surface text-foreground hover:border-border-strong',
                      )}
                    >
                      <span className="text-small font-medium">
                        {option.charAt(0) + option.slice(1).toLowerCase()}
                      </span>
                      {style === option ? <Check className="size-4" aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-[0.6875rem] leading-relaxed text-subtle">
                  {t('onboarding.preferenceNote')}
                </p>
              </Screen>
            ) : null}

            {/* 4 — Language ------------------------------------------------- */}
            {step === 4 ? (
              <Screen title={t('onboarding.languageTitle')} body={t('onboarding.languageBody')}>
                <div className="mt-5 grid gap-2 sm:grid-cols-3">
                  {ORDERED_LOCALES.map((entry) => (
                    <button
                      key={entry.code}
                      type="button"
                      onClick={() => {
                        setLocale(entry.code);
                        persistLocaleCookie(entry.code);
                        persist({ locale: entry.code });
                      }}
                      aria-pressed={locale === entry.code}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-ruya border px-4 py-3 text-start transition-colors',
                        locale === entry.code
                          ? 'border-accent bg-accent-soft text-accent-strong'
                          : 'border-border bg-surface text-foreground hover:border-border-strong',
                      )}
                    >
                      <span>
                        <span className="block text-small font-medium">{entry.label}</span>
                        <span className="block text-[0.6875rem] text-subtle">{entry.direction.toUpperCase()}</span>
                      </span>
                      {locale === entry.code ? <Check className="size-4" aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
              </Screen>
            ) : null}

            {/* 5 — Dream habits -------------------------------------------- */}
            {step === 5 ? (
              <Screen title={t('onboarding.habitsTitle')} body={t('onboarding.habitsBody')}>
                <div className="mt-5 space-y-5">
                  <Choice
                    label={t('onboarding.habitsFrequency')}
                    name="frequency"
                    options={[
                      { value: 'often', label: t('onboarding.habitsFrequencyOften') },
                      { value: 'sometimes', label: t('onboarding.habitsFrequencySometimes') },
                      { value: 'rarely', label: t('onboarding.habitsFrequencyRarely') },
                    ]}
                    value={answers.frequency ?? ''}
                    onChange={(value) => setAnswers((previous) => ({ ...previous, frequency: value }))}
                    optionalLabel={t('common.optional')}
                  />

                  <Choice
                    label={t('onboarding.habitsWrite')}
                    name="writing"
                    options={[
                      { value: 'yes', label: t('onboarding.habitsWriteYes') },
                      { value: 'sometimes', label: t('onboarding.habitsWriteSometimes') },
                      { value: 'no', label: t('onboarding.habitsWriteNo') },
                    ]}
                    value={answers.writing ?? ''}
                    onChange={(value) => setAnswers((previous) => ({ ...previous, writing: value }))}
                    optionalLabel={t('common.optional')}
                  />

                  <div className="flex items-start justify-between gap-4 rounded-ruya border border-border bg-surface p-3.5">
                    <div className="min-w-0">
                      <p className="text-small text-foreground">{t('onboarding.habitsRecurring')}</p>
                      <p className="mt-0.5 text-[0.6875rem] text-subtle">{t('common.optional')}</p>
                    </div>
                    <Switch
                      checked={answers.recurring === 'yes'}
                      onCheckedChange={(value) =>
                        setAnswers((previous) => ({ ...previous, recurring: value ? 'yes' : 'no' }))
                      }
                      aria-label={t('onboarding.habitsRecurring')}
                    />
                  </div>

                  <div className="flex items-start justify-between gap-4 rounded-ruya border border-border bg-surface p-3.5">
                    <div className="min-w-0">
                      <p className="text-small text-foreground">{t('onboarding.habitsReminders')}</p>
                      <p className="mt-0.5 text-[0.6875rem] text-subtle">
                        {t('settings.dreamReminderHint')}
                      </p>
                    </div>
                    <Switch
                      checked={reminders}
                      onCheckedChange={setReminders}
                      aria-label={t('onboarding.habitsReminders')}
                    />
                  </div>
                </div>
              </Screen>
            ) : null}

            {/* 6 — Privacy -------------------------------------------------- */}
            {step === 6 ? (
              <Screen title={t('onboarding.privacyTitle')} body={t('onboarding.privacyBody')}>
                <ul className="mt-5 space-y-2.5">
                  {[
                    'onboarding.privacyPoint1',
                    'onboarding.privacyPoint2',
                    'onboarding.privacyPoint3',
                    'onboarding.privacyPoint4',
                    'onboarding.privacyPoint5',
                    'onboarding.privacyPoint6',
                  ].map((key) => (
                    <li key={key} className="flex gap-2.5 text-small text-muted">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
                      {t(key)}
                    </li>
                  ))}
                </ul>

                <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-small text-muted">
                  <Checkbox
                    checked={answers.privacyAcknowledged === 'yes'}
                    onCheckedChange={(value) =>
                      setAnswers((previous) => ({
                        ...previous,
                        privacyAcknowledged: value ? 'yes' : 'no',
                      }))
                    }
                    className="mt-0.5"
                  />
                  {t('auth.agreeToTerms')}
                </label>
              </Screen>
            ) : null}

            {/* 7 — Finish --------------------------------------------------- */}
            {step === 7 ? (
              <div className="text-center">
                <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-accent/30 bg-accent-soft text-accent-strong">
                  <Sparkles className="size-6" aria-hidden="true" />
                </span>
                <h1 className="ruya-serif mt-5 text-title text-foreground">
                  {t('onboarding.finishTitle')}
                </h1>
                <p className="mt-3 text-subheading text-muted">{t('onboarding.finishBody')}</p>

                <Button size="xl" className="mt-7" onClick={finish} loading={pending}>
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t('onboarding.finishCta')}
                </Button>

                <p className="mt-4 text-[0.6875rem] text-subtle">{t('landing.disclaimer')}</p>
              </div>
            ) : null}

            {/* Navigation -------------------------------------------------- */}
            {step < 7 ? (
              <div className="mt-8 flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={goBack}
                  disabled={step === 1}
                  className={cn(step === 1 && 'invisible')}
                >
                  <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
                  {t('common.back')}
                </Button>

                <div className="flex items-center gap-2">
                  {step > 1 ? (
                    <Button type="button" variant="ghost" onClick={goNext}>
                      {t('common.skip')}
                    </Button>
                  ) : null}

                  <Button type="button" onClick={goNext} loading={pending}>
                    {step === 6 ? t('common.continue') : t('common.next')}
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}

            {pending ? (
              <p className="mt-4 flex items-center justify-center gap-2 text-[0.6875rem] text-subtle">
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                {t('common.saving')}
              </p>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}

function Screen({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <h1 className="ruya-serif text-title text-foreground">{title}</h1>
      <p className="mt-3 max-w-xl text-subheading text-muted">{body}</p>
      {children}
    </div>
  );
}

function Choice({
  label,
  name,
  options,
  value,
  onChange,
  optionalLabel,
}: {
  label: string;
  name: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  optionalLabel: string;
}) {
  return (
    <fieldset>
      <legend className="text-small font-medium text-foreground">
        {label} <span className="ms-1 text-[0.6875rem] font-normal text-subtle">({optionalLabel})</span>
      </legend>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-full border px-3.5 py-2 text-small font-medium transition-colors',
              value === option.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={value} />
    </fieldset>
  );
}

export { Input };
