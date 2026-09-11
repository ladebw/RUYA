import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Container } from '@/components/layout/page-header';
import { ReadingComposer } from '@/features/reading/reading-composer';
import { ReadingRow } from '@/features/reading/reading-row';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getRecentReadings } from '@/services/reading/service';

export const metadata: Metadata = { title: 'RUYA' };

/**
 * Home.
 *
 * One input. Everything else on this page is a quiet reminder that RUYA
 * remembers what you have asked before.
 */
export default async function HomePage() {
  const user = await requireUser('/home');
  const { t, locale } = await getLocaleContext();

  const recent = await getRecentReadings(user.id, 3);

  return (
    <Container size="narrow" className="py-10 sm:py-16">
      <ReadingComposer locale={locale} />

      {recent.length > 0 ? (
        <section className="mt-14 border-t border-border pt-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="ruya-eyebrow">{t('reading.recent')}</h2>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-small text-muted transition-colors hover:text-foreground"
            >
              {t('reading.historyTitle')}
              <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>

          <ul className="mt-4 space-y-1">
            {recent.map((reading) => (
              <li key={reading.id}>
                <ReadingRow reading={reading} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-14 border-t border-border pt-8 text-small leading-relaxed text-subtle">
          {t('reading.recentEmpty')}. {t('reading.recentEmptyBody')}
        </p>
      )}
    </Container>
  );
}
