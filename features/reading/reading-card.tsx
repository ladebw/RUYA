import { BookOpen } from 'lucide-react';

import { getTranslator } from '@/lib/i18n/translator';
import { formatDate } from '@/lib/utils';
import type { ReadingCardData } from '@/services/reading/service';

export interface ReadingCardProps {
  card: ReadingCardData;
  createdAt: Date;
  locale?: string;
  /** The "Chat about this" control, supplied by the client wrapper. */
  action?: React.ReactNode;
}

/**
 * The reading.
 *
 * One card, not a dashboard. It shows the reading itself, a handful of details
 * only when the reading actually said something about them, and a quiet source
 * line at the bottom. Nothing about how the reading was produced appears here —
 * no model name, no passage counts, no confidence, no technical metadata.
 */
export async function ReadingCard({ card, createdAt, locale = 'en', action }: ReadingCardProps) {
  const t = await getTranslator();

  const paragraphs = card.overall
    .split('\n\n')
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const details = card.keyDetails.slice(0, 3);

  return (
    <article className="animate-ruya-rise">
      <header>
        <h1 className="ruya-serif text-display text-foreground">{card.title}</h1>
        <p className="mt-3 text-[0.6875rem] uppercase tracking-[0.1em] text-subtle">
          {formatDate(createdAt, locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
      </header>

      {card.summary ? (
        <p className="ruya-serif mt-7 text-heading leading-snug text-muted">{card.summary}</p>
      ) : null}

      <div className="mt-7 space-y-4 text-body leading-relaxed text-foreground">
        {paragraphs.length > 0 ? (
          paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
        ) : (
          <p className="text-muted">{t('reading.incompleteBody')}</p>
        )}
      </div>

      {/* Details — only the ones this reading genuinely addressed. */}
      {details.length > 0 ? (
        <section className="mt-9 border-t border-border pt-7">
          <p className="ruya-eyebrow mb-4">{t('reading.keyDetails')}</p>
          <dl className="space-y-4">
            {details.map((detail) => (
              <div key={detail.name}>
                <dt className="text-subheading font-medium text-foreground">{detail.name}</dt>
                <dd className="mt-1 text-small leading-relaxed text-muted">{detail.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {/* Sources — present, quiet, unobtrusive. */}
      {card.sources.length > 0 ? (
        <footer className="mt-9 border-t border-border pt-5">
          <p className="flex items-start gap-2 text-[0.6875rem] leading-relaxed text-subtle">
            <BookOpen className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            <span>
              {t('reading.sources')}:{' '}
              {card.sources.map((source, index) => (
                <span key={`${source.title}-${index}`}>
                  {index > 0 ? ' · ' : ''}
                  <span className="text-muted">{source.title}</span>
                  {source.author ? ` — ${source.author}` : ''}
                </span>
              ))}
            </span>
          </p>
        </footer>
      ) : null}

      {action ? <div className="mt-8">{action}</div> : null}
    </article>
  );
}
