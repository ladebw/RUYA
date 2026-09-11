import Link from 'next/link';
import {
  BookOpen,
  Eye,
  Feather,
  Layers,
  LineChart,
  Lock,
  Moon,
  Quote,
  Sparkles,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata = {
  title: 'RUYA — Understand what your dreams are telling you',
};

/** Static marketing page; copy comes from the active locale dictionary. */
export default async function LandingPage() {
  const { t } = await getLocaleContext();

  const features = [
    {
      icon: Eye,
      title: t('landing.featureUnderstandTitle'),
      body: t('landing.featureUnderstandBody'),
    },
    {
      icon: Feather,
      title: t('landing.featureJournalTitle'),
      body: t('landing.featureJournalBody'),
    },
    {
      icon: LineChart,
      title: t('landing.featurePatternsTitle'),
      body: t('landing.featurePatternsBody'),
    },
    {
      icon: Layers,
      title: t('landing.featureTraditionsTitle'),
      body: t('landing.featureTraditionsBody'),
    },
    {
      icon: Lock,
      title: t('landing.featurePrivacyTitle'),
      body: t('landing.featurePrivacyBody'),
    },
  ];

  const steps = [
    { title: t('landing.howStep1Title'), body: t('landing.howStep1Body') },
    { title: t('landing.howStep2Title'), body: t('landing.howStep2Body') },
    { title: t('landing.howStep3Title'), body: t('landing.howStep3Body') },
    { title: t('landing.howStep4Title'), body: t('landing.howStep4Body') },
  ];

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div className="animate-ruya-rise">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft/70 px-3 py-1.5 text-micro uppercase tracking-[0.14em] text-accent-strong">
                <Sparkles className="size-3" aria-hidden="true" />
                {t('landing.heroEyebrow')}
              </span>

              <h1 className="ruya-serif mt-6 text-display text-foreground">
                {t('landing.heroTitle')}
              </h1>

              <p className="mt-6 max-w-xl text-subheading text-muted">
                {t('landing.heroSubtitle')}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg">
                  <Link href="/register">{t('landing.primaryCta')}</Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="/symbols">{t('landing.secondaryCta')}</Link>
                </Button>
              </div>

              <p className="mt-6 max-w-lg text-small text-subtle">{t('landing.disclaimer')}</p>
            </div>

            {/* Sample interpretation — static illustration of the output shape. */}
            <div className="animate-ruya-rise lg:ps-4" style={{ animationDelay: '80ms' }}>
              <Card variant="elevated" padding="lg" className="relative">
                <div className="flex items-center justify-between gap-3">
                  <p className="ruya-eyebrow">Sample reading</p>
                  <Moon className="size-4 text-accent" aria-hidden="true" />
                </div>

                <h2 className="ruya-serif mt-3 text-heading text-foreground">
                  The house with the unlocked door
                </h2>

                <p className="mt-3 text-small text-muted">
                  {t('interpretation.summary')}
                </p>
                <p className="mt-1 text-body text-foreground">
                  A familiar place that is not quite yours, and a door you are free to open.
                </p>

                <div className="mt-5">
                  <p className="ruya-eyebrow mb-2">{t('interpretation.keySymbols')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip label="House" tone="accent" />
                    <Chip label="Door" tone="accent" />
                    <Chip label="Water" tone="accent" />
                    <Chip label="Number 7" tone="accent" />
                  </div>
                </div>

                <div className="mt-5 rounded-ruya border border-border bg-surface-sunken p-3.5">
                  <p className="flex gap-2 text-small text-muted">
                    <Quote className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>
                      This symbol has traditionally been associated with transitions and with
                      thresholds a person is deciding whether to cross.
                    </span>
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-micro text-subtle">
                  <BookOpen className="size-3.5" aria-hidden="true" />
                  {t('interpretation.grounded', { count: 4 })}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Features */}
      <section className="border-t border-border bg-surface/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <h2 className="ruya-serif max-w-2xl text-title text-foreground">
            {t('landing.featuresTitle')}
          </h2>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Card
                key={feature.title}
                variant="default"
                padding="lg"
                className={index === 0 ? 'sm:col-span-2 lg:col-span-2' : undefined}
              >
                <span className="flex size-10 items-center justify-center rounded-ruya border border-accent/25 bg-accent-soft text-accent-strong">
                  <feature.icon className="size-4.5" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="ruya-serif mt-4 text-heading text-foreground">{feature.title}</h3>
                <p className="mt-2 max-w-xl text-body text-muted">{feature.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- How it works */}
      <section className="border-t border-border">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <h2 className="ruya-serif text-title text-foreground">{t('landing.howTitle')}</h2>

          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="relative ps-10">
                <span
                  className="absolute start-0 top-0 flex size-7 items-center justify-center rounded-full border border-border bg-surface-sunken text-small font-medium tabular-nums text-accent-strong"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <h3 className="text-subheading font-medium text-foreground">{step.title}</h3>
                <p className="mt-1.5 text-small text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------- Closing CTA */}
      <section className="border-t border-border bg-surface/50">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-8">
          <Logo size="lg" accentDot />
          <h2 className="ruya-serif mt-6 text-title text-foreground">
            {t('landing.closingTitle')}
          </h2>
          <p className="mt-3 max-w-md text-body text-muted">{t('landing.closingBody')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/register">{t('landing.closingCta')}</Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href="/login">{t('auth.signIn')}</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
