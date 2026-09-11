import Link from 'next/link';
import { Star } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { getTranslator } from '@/lib/i18n/translator';
import { cn, formatDate, truncate } from '@/lib/utils';
import type { DreamCard as DreamCardData } from '@/services/dreams/service';

export interface DreamCardProps {
  dream: DreamCardData;
  locale?: string;
  className?: string;
  /** `compact` is used inside "related dreams" lists. */
  variant?: 'default' | 'compact';
}

export async function DreamCard({ dream, locale = 'en', className, variant = 'default' }: DreamCardProps) {
  const t = await getTranslator();
  const interpretation = dream.interpretations[0];
  const topEmotion = dream.emotions[0];

  return (
    <Card
      variant="interactive"
      padding={variant === 'compact' ? 'sm' : 'md'}
      className={cn('group', className)}
    >
      <Link href={`/dreams/${dream.id}`} className="block focus-visible:outline-none">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-subheading font-medium text-foreground">{dream.title}</h3>
            <p className="mt-0.5 text-[0.6875rem] uppercase tracking-[0.08em] text-subtle">
              {formatDate(dream.dreamDate, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>

          <span className="flex shrink-0 items-center gap-1.5">
            {dream.isFavorite ? (
              <Star className="size-3.5 fill-accent text-accent" aria-label={t('dreams.favorite')} />
            ) : null}
            {dream.recurring ? <Badge variant="accent">{t('dreams.recurringBadge')}</Badge> : null}
          </span>
        </div>

        <p className="mt-2.5 line-clamp-2 text-small text-muted">
          {dream.content ? truncate(dream.content, 190) : interpretation?.summary}
        </p>

        {dream.symbols.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {dream.symbols.slice(0, variant === 'compact' ? 3 : 4).map((symbol) => (
              <Chip key={symbol.slug} label={symbol.canonicalName} tone="muted" />
            ))}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.6875rem] text-subtle">
          {topEmotion ? (
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              {topEmotion.label}
            </span>
          ) : null}

          {interpretation ? (
            <span>
              {t('interpretation.overall')} · {interpretation.style.toLowerCase()}
            </span>
          ) : (
            <span>{t('dreams.notInterpreted')}</span>
          )}

          <span>{t('interpret.wordCount', { count: dream.wordCount })}</span>
        </div>
      </Link>
    </Card>
  );
}
