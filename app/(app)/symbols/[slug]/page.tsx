import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, Compass, Lock, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Separator } from '@/components/ui/primitives';
import { Container } from '@/components/layout/page-header';
import { categoryDisplayName } from '@/features/symbols/categories';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import {
  getRelatedSymbols,
  getSymbolBySlug,
  getUserSymbolOccurrences,
} from '@/services/symbols/service';
import { humanizeTradition } from '@/services/symbols/meanings';
import { trackEvent } from '@/services/analytics/events';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const symbol = await getSymbolBySlug(slug);
  return {
    title: symbol?.canonicalName ?? 'Symbol',
    description: symbol?.description?.slice(0, 160),
  };
}

export default async function SymbolDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser('/symbols');
  const { slug } = await params;
  const { t, locale } = await getLocaleContext();

  const symbol = await getSymbolBySlug(slug);
  if (!symbol) notFound();

  const [related, occurrences] = await Promise.all([
    getRelatedSymbols(symbol),
    getUserSymbolOccurrences(user.id, symbol.slug),
  ]);

  await trackEvent('symbol_opened', {
    userId: user.id,
    props: { slug: symbol.slug, category: symbol.category },
  });

  const grouped = new Map<string, typeof symbol.meanings>();
  for (const meaning of symbol.meanings) {
    const list = grouped.get(meaning.tradition) ?? [];
    list.push(meaning);
    grouped.set(meaning.tradition, list);
  }

  return (
    <Container size="default" className="space-y-7 py-6 sm:py-9">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ms-2 mb-3">
          <Link href="/symbols">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            {t('nav.symbols')}
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="ruya-eyebrow">{categoryDisplayName(symbol.category)}</p>
            <h1 className="ruya-serif mt-2 text-display text-foreground">{symbol.canonicalName}</h1>
          </div>
          <Badge variant="accent" size="md">
            {occurrences.total > 0
              ? t('symbols.appearances', { count: occurrences.total })
              : t('symbols.noAppearances')}
          </Badge>
        </div>

        {symbol.aliases.length > 0 ? (
          <p className="mt-4 text-small text-subtle">
            {t('symbols.aliases')}: {symbol.aliases.map((alias) => alias.alias).slice(0, 8).join(' · ')}
          </p>
        ) : null}
      </div>

      {/* Overview ---------------------------------------------------------- */}
      <Card variant="elevated" padding="lg">
        <p className="ruya-eyebrow mb-3">{t('symbols.overview')}</p>
        <p className="text-body leading-relaxed text-foreground">{symbol.description}</p>
      </Card>

      {/* Meanings by tradition -------------------------------------------- */}
      {grouped.size > 0 ? (
        <section className="space-y-3">
          <h2 className="ruya-serif text-heading text-foreground">
            {t('symbols.traditionalInterpretations')}
          </h2>

          {Array.from(grouped.entries()).map(([tradition, meanings]) => (
            <Card key={tradition} variant="default" padding="lg">
              <div className="flex items-center gap-2.5">
                <Sparkles className="size-4 text-accent-strong" aria-hidden="true" />
                <h3 className="text-subheading font-medium text-foreground">
                  {humanizeTradition(tradition as never)}
                </h3>
              </div>

              {meanings.map((meaning) => (
                <div key={meaning.id} className="mt-3.5 space-y-3">
                  <p className="text-body leading-relaxed text-foreground">{meaning.meaning}</p>

                  {meaning.positiveThemes.length > 0 || meaning.negativeThemes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {meaning.positiveThemes.map((theme) => (
                        <Badge key={`p-${theme}`} variant="success">
                          {theme}
                        </Badge>
                      ))}
                      {meaning.negativeThemes.map((theme) => (
                        <Badge key={`n-${theme}`} variant="warning">
                          {theme}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {meaning.contextRules.length > 0 ? (
                    <ul className="space-y-1.5">
                      {meaning.contextRules.map((rule) => (
                        <li key={rule} className="flex gap-2 text-small text-muted">
                          <span
                            className="mt-1.5 size-1 shrink-0 rounded-full bg-accent"
                            aria-hidden="true"
                          />
                          {rule}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </Card>
          ))}
        </section>
      ) : null}

      {/* The dreamer's own dreams ----------------------------------------- */}
      <section className="space-y-3">
        <div>
          <h2 className="ruya-serif text-heading text-foreground">{t('symbols.yourDreams')}</h2>
          <p className="mt-1.5 flex items-center gap-1.5 text-small text-subtle">
            <Lock className="size-3.5" aria-hidden="true" />
            {t('symbols.yourDreamsPrivate')}
          </p>
        </div>

        {occurrences.occurrences.length > 0 ? (
          <div className="space-y-2.5">
            {occurrences.occurrences.map((occurrence) => (
              <Card key={`${occurrence.dreamId}-${occurrence.dreamDate.toISOString()}`} variant="default" padding="md">
                <Link href={`/dreams/${occurrence.dreamId}`} className="block">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="truncate text-small font-medium text-foreground">
                      {occurrence.dreamTitle}
                    </h3>
                    <span className="shrink-0 text-[0.6875rem] text-subtle">
                      {formatDate(occurrence.dreamDate, locale, { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                  {occurrence.context ? (
                    <p className="mt-1.5 line-clamp-2 text-small italic text-muted">
                      {occurrence.context}
                    </p>
                  ) : null}
                </Link>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title={t('symbols.noAppearances')}
            description={t('symbols.emptyBody')}
            size="sm"
            action={
              <Button asChild variant="secondary">
                <Link href="/interpret">{t('interpret.submit')}</Link>
              </Button>
            }
          />
        )}
      </section>

      {/* Related symbols --------------------------------------------------- */}
      {related.length > 0 ? (
        <section>
          <h2 className="ruya-serif mb-3 text-heading text-foreground">
            {t('symbols.relatedSymbols')}
          </h2>
          <div className="ruya-rail">
            {related.map((entry) => (
              <Chip key={entry.id} label={entry.canonicalName} href={`/symbols/${entry.slug}`} tone="accent" />
            ))}
          </div>
        </section>
      ) : null}

      {/* References -------------------------------------------------------- */}
      <Separator />

      <Card variant="sunken" padding="md">
        <p className="flex items-start gap-2 text-small text-muted">
          <BookOpen className="mt-0.5 size-3.5 shrink-0 text-subtle" aria-hidden="true" />
          {t('interpretation.notCertain')}
        </p>
      </Card>
    </Container>
  );
}
