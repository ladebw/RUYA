import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/layout/page-header';
import { ReadingCard, ReadingPerspectiveCard, ReadingStandOutCard } from '@/features/reading/reading-card';
import { ReadingChatCard } from '@/features/reading/reading-chat-card';
import { ReadingRetry } from '@/features/reading/reading-retry';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getReading } from '@/services/reading/service';
import { assessDreamSafety, SUPPORT_RESOURCES } from '@/services/safety/detection';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser('/history');
  const { id } = await params;
  const reading = await getReading(user.id, id);
  return { title: reading?.card.title ?? 'Reading' };
}

/**
 * One reading, and the conversation that can grow from it.
 *
 * Deliberately not a dashboard and deliberately not a research paper: a title,
 * a few paragraphs, a handful of things worth noticing, one closing thought,
 * and two ways forward. Nothing about how the reading was produced appears
 * anywhere on this page.
 */
export default async function ReadingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ incomplete?: string }>;
}) {
  const user = await requireUser('/history');
  const { id } = await params;
  const { incomplete } = await searchParams;
  const { t, locale } = await getLocaleContext();

  const reading = await getReading(user.id, id);
  if (!reading) notFound();

  const safety = assessDreamSafety(reading.text);

  return (
    <Container size="narrow" className="py-8 sm:py-12">
      <Button asChild variant="ghost" size="sm" className="-ms-2 mb-8">
        <Link href="/history">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('nav.history')}
        </Link>
      </Button>

      {/* Safety first: content suggesting real distress is not treated as symbolism. */}
      {safety.shouldSurfaceSupport ? (
        <Card variant="default" padding="md" className="mb-8 border-warning/40 bg-warning-soft">
          <p className="text-small leading-relaxed text-warning">{safety.message}</p>
          <ul className="mt-3 space-y-1.5">
            {SUPPORT_RESOURCES.map((resource) => (
              <li key={resource} className="flex gap-2 text-[0.6875rem] text-warning">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                {resource}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {incomplete === '1' || !reading.hasInterpretation ? (
        <Card variant="default" padding="lg" className="mb-8">
          <h2 className="ruya-serif text-heading text-foreground">
            {t('reading.incompleteTitle')}
          </h2>
          <p className="mt-2 text-small text-muted">{t('reading.incompleteBody')}</p>
          <div className="mt-4">
            <ReadingRetry readingId={reading.id} />
          </div>
        </Card>
      ) : null}

      {/*
        The reading, then the one thing to do about it.
        
        Each part is its own card with the dark page showing between them, so
        the page breathes and the reading can be taken a piece at a time. The
        original words are not repeated here — they are kept for the
        conversation, and the reader already knows what they wrote.
      */}
      <div className="space-y-4 sm:space-y-5">
        <ReadingCard
          card={reading.card}
          createdAt={reading.createdAt}
          topic={reading.intent}
          locale={locale}
        />

        <ReadingStandOutCard standOut={reading.card.standOut} />

        {reading.card.gentlePerspective ? (
          <ReadingPerspectiveCard perspective={reading.card.gentlePerspective} />
        ) : null}

        <ReadingChatCard readingId={reading.id} />
      </div>
    </Container>
  );
}
