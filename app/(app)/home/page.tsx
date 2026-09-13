import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/page-header';
import { ExploreCard } from '@/features/reading/explore-card';
import { READING_EXAMPLES } from '@/features/reading/examples';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'RUYA' };

/**
 * Home.
 *
 * A discovery page, not a dashboard and not a form: what RUYA is for, one
 * strong way in, and a visual index of the kinds of things people bring it.
 *
 * Every card opens the same universal input with a matching placeholder — the
 * categories are invitations, never modes, and there is no per-category tool.
 *
 * Reading history deliberately does not appear here; it is a row on Profile.
 */
export default async function HomePage() {
  await requireUser('/home');
  const { t } = await getLocaleContext();

  return (
    <Container size="default" className="py-10 sm:py-14">
      <section className="animate-ruya-rise">
        <h1 className="ruya-serif max-w-2xl text-display text-foreground">
          {t('home.headline')}
        </h1>
        <p className="mt-4 max-w-xl text-subheading leading-relaxed text-muted">
          {t('home.subhead')}
        </p>

        <Button asChild size="lg" className="mt-7 w-full sm:w-auto">
          <Link href="/interpret">
            {t('home.cta')}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <section className="mt-12 border-t border-border pt-8 sm:mt-14">
        <h2 className="ruya-eyebrow">{t('home.examplesLabel')}</h2>

        {/*
          One card per row on phones, two from 640px, three from 1024px.
          
          The artwork is portrait, which changes what "too narrow" means: at
          768px the app shell adds a 240px sidebar and leaves ~480px of content,
          so two columns give ~228px cards — which with a landscape crop was an
          unusably short 133px band, but as portrait art is a comfortable 285px
          of image. Three columns wait until 1024px, where the container stops
          growing, so cards never stretch wide on a large display.
        */}
        <ul className="ruya-stagger mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {READING_EXAMPLES.map((example, index) => (
            <li key={example.topic} className="h-full">
              <ExploreCard
                example={example}
                title={t(example.titleKey)}
                body={t(example.bodyKey)}
                imageAlt={t(example.image.altKey)}
                priority={index === 0}
              />
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
