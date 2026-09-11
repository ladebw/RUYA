import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/page-header';
import { READING_EXAMPLES } from '@/features/reading/examples';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'RUYA' };

/**
 * Home.
 *
 * A discovery page, not a dashboard and not a form: what RUYA is for, one
 * strong way in, and a handful of examples of the kinds of things people bring
 * it. Tapping an example opens the same universal input with a matching
 * placeholder — the examples are invitations, never modes.
 *
 * Reading history deliberately does not appear here; it is a row on Profile.
 */
export default async function HomePage() {
  await requireUser('/home');
  const { t } = await getLocaleContext();

  return (
    <Container size="narrow" className="py-10 sm:py-16">
      <section className="animate-ruya-rise">
        <h1 className="ruya-serif text-display text-foreground">{t('home.headline')}</h1>
        <p className="mt-4 max-w-lg text-subheading leading-relaxed text-muted">
          {t('home.subhead')}
        </p>

        <Button asChild size="xl" className="mt-8 w-full sm:w-auto">
          <Link href="/interpret">
            {t('home.cta')}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <section className="mt-14 border-t border-border pt-8">
        <h2 className="ruya-eyebrow">{t('home.examplesLabel')}</h2>

        <ul className="ruya-stagger mt-4 grid gap-2.5 sm:grid-cols-2">
          {READING_EXAMPLES.map((example) => (
            <li key={example.topic}>
              <Link
                href={`/interpret?topic=${example.topic}`}
                className="group flex h-full items-center gap-3 rounded-ruya-lg border border-border bg-surface px-4 py-3.5 transition-colors duration-200 hover:border-border-strong hover:bg-surface-sunken"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium text-foreground">
                    {t(example.titleKey)}
                  </span>
                  <span className="mt-0.5 block text-small leading-snug text-muted">
                    {t(example.bodyKey)}
                  </span>
                </span>

                <ArrowRight
                  className="size-4 shrink-0 text-subtle transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
