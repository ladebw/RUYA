import Link from 'next/link';
import { BookOpen, Eye, Layers, Lock, PenLine } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata = {
  title: 'RUYA — Bring RUYA what is on your mind',
};

/**
 * Landing.
 *
 * RUYA is presented as broader than dreams: anything a person brings that old
 * reference traditions have something to say about. The reference library and
 * its sourcing is the claim being made — not supernatural certainty, which the
 * closing disclaimer states outright.
 *
 * Slightly shorter than the previous version: one dominant CTA, three steps,
 * and the privacy promise. No feature grid.
 */
export default async function LandingPage() {
  const { t } = await getLocaleContext();

  const topics = t('landing.topicsList')
    .split('·')
    .map((topic) => topic.trim())
    .filter(Boolean);

  const steps = [
    { title: t('landing.step1Title'), body: t('landing.step1Body'), icon: PenLine },
    { title: t('landing.step2Title'), body: t('landing.step2Body'), icon: Eye },
    { title: t('landing.step3Title'), body: t('landing.step3Body'), icon: BookOpen },
  ];

  return (
    <>
      {/* Hero ------------------------------------------------------------- */}
      <section className="relative">
        <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-16 text-center sm:px-6 sm:pb-24 sm:pt-24">
          <div className="animate-ruya-rise">
            <Logo size="xl" />

            <h1 className="ruya-serif mt-10 text-display text-foreground">
              {t('landing.heroTitle')}
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-subheading leading-relaxed text-muted">
              {t('landing.heroSubtitle')}
            </p>

            <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button asChild size="xl" className="w-full sm:w-auto">
                <Link href="/register">{t('landing.primaryCta')}</Link>
              </Button>
              <Button asChild variant="ghost" size="lg" className="w-full sm:w-auto">
                <Link href="/login">{t('auth.signIn')}</Link>
              </Button>
            </div>

            <p className="mt-7 text-[0.6875rem] uppercase tracking-[0.14em] text-subtle">
              {t('landing.topicsLabel')}
            </p>
            <p className="mt-3 text-small text-muted">{topics.join(' · ')}</p>
          </div>
        </div>
      </section>

      {/* How it works ------------------------------------------------------ */}
      <section className="border-t border-border bg-surface/50">
        <div className="mx-auto w-full max-w-4xl px-5 py-16 sm:px-6 sm:py-20">
          <ol className="grid gap-8 sm:grid-cols-3 sm:gap-6">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span className="flex size-9 items-center justify-center rounded-full border border-accent/25 bg-accent-soft text-accent-strong">
                  <step.icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h2 className="ruya-serif mt-4 text-heading text-foreground">{step.title}</h2>
                <p className="mt-2 text-body leading-relaxed text-muted">{step.body}</p>
                <span className="sr-only">{index + 1}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Grounded and private ---------------------------------------------- */}
      <section className="border-t border-border">
        <div className="mx-auto grid w-full max-w-4xl gap-4 px-5 py-16 sm:grid-cols-2 sm:px-6 sm:py-20">
          <Card variant="default" padding="lg">
            <span className="flex size-9 items-center justify-center rounded-ruya border border-accent/25 bg-accent-soft text-accent-strong">
              <Layers className="size-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="ruya-serif mt-4 text-heading text-foreground">
              {t('landing.featureTraditionsTitle')}
            </h2>
            <p className="mt-2 text-body leading-relaxed text-muted">
              {t('landing.featureTraditionsBody')}
            </p>
          </Card>

          <Card variant="default" padding="lg">
            <span className="flex size-9 items-center justify-center rounded-ruya border border-accent/25 bg-accent-soft text-accent-strong">
              <Lock className="size-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="ruya-serif mt-4 text-heading text-foreground">
              {t('landing.featurePrivacyTitle')}
            </h2>
            <p className="mt-2 text-body leading-relaxed text-muted">
              {t('landing.featurePrivacyBody')}
            </p>
          </Card>
        </div>
      </section>

      {/* Closing CTA ------------------------------------------------------- */}
      <section className="border-t border-border bg-surface/50">
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-5 py-16 text-center sm:px-6 sm:py-20">
          <h2 className="ruya-serif text-title text-foreground">{t('landing.closingTitle')}</h2>
          <p className="mt-3 text-body text-muted">{t('landing.closingBody')}</p>

          <Button asChild size="xl" className="mt-8 w-full sm:w-auto">
            <Link href="/register">{t('landing.primaryCta')}</Link>
          </Button>

          <p className="mt-8 max-w-lg text-[0.6875rem] leading-relaxed text-subtle">
            {t('landing.disclaimer')}
          </p>
        </div>
      </section>
    </>
  );
}
