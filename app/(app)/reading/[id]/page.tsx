import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/layout/page-header';
import { ReadingCard } from '@/features/reading/reading-card';
import { ReadingExperience } from '@/features/reading/reading-experience';
import { ReadingRetry } from '@/features/reading/reading-retry';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getConversation } from '@/services/reading/chat';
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
 * Deliberately not a dashboard: the reading, a few details, a quiet source
 * line, and one way forward.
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

  const messages = await getConversation(user.id, reading.id);
  const safety = assessDreamSafety(reading.text);

  const suggestions = buildSuggestions(reading.card.keyDetails, t);

  const conversation = messages.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
    citations: Array.isArray(message.citations)
      ? (message.citations as Array<{ title?: string; author?: string; tradition?: string; excerpt?: string }>).map(
          (citation) => ({
            title: citation.title ?? '',
            author: citation.author ?? '',
            tradition: citation.tradition ?? '',
            excerpt: citation.excerpt ?? '',
          }),
        )
      : [],
  }));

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

      <ReadingExperience
        readingId={reading.id}
        messages={conversation}
        suggestions={suggestions}
        card={
          <ReadingCard
            card={reading.card}
            createdAt={reading.createdAt}
            locale={locale}
            action={
              <Button asChild variant="secondary" size="lg">
                <Link href="/home">
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t('reading.readAgain')}
                </Link>
              </Button>
            }
          />
        }
      />

      {/* The original words, kept available but never leading. */}
      <details className="mt-12 border-t border-border pt-6">
        <summary className="cursor-pointer text-small text-subtle transition-colors hover:text-muted">
          {t('reading.yourWords')}
        </summary>
        <p className="mt-4 whitespace-pre-wrap text-small leading-relaxed text-muted">
          {reading.text}
        </p>
      </details>
    </Container>
  );
}

/** Suggestion chips derived from the reading itself. */
function buildSuggestions(
  details: Array<{ name: string }>,
  t: (key: string, values?: Record<string, string | number>) => string,
): string[] {
  const suggestions: string[] = [];

  const first = details[0];
  if (first) {
    suggestions.push(t('chat.suggestSymbol', { symbol: first.name.toLowerCase() }));
  }

  suggestions.push(t('chat.suggestTradition'));
  suggestions.push(t('chat.suggestSign'));

  return suggestions.slice(0, 3);
}
