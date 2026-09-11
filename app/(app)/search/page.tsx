import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass, Search as SearchIcon, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { SymbolSearch } from '@/features/symbols/symbol-search';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { unifiedSearch } from '@/services/search/service';

export const metadata: Metadata = { title: 'Search' };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireUser('/search');
  const { t, locale } = await getLocaleContext();
  const params = await searchParams;

  const query = params.q?.trim() ?? '';
  const results = query.length >= 2 ? await unifiedSearch(user.id, query, { limit: 10 }) : null;

  return (
    <Container size="default" className="space-y-7 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('common.search')}
        title={t('search.title')}
        description={t('search.placeholder')}
      />

      <SymbolSearch initialQuery={query} />

      {!results ? (
        <EmptyState
          icon={SearchIcon}
          title={t('search.hint')}
          description={t('search.noResultsBody')}
        />
      ) : results.total === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title={t('search.noResults')}
          description={t('search.noResultsBody')}
        />
      ) : (
        <div className="space-y-7">
          {results.dreams.length > 0 ? (
            <Section title={t('search.dreams')}>
              <div className="space-y-2.5">
                {results.dreams.map((dream) => (
                  <Card key={dream.id} variant="interactive" padding="md">
                    <Link href={`/dreams/${dream.id}`} className="block">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="truncate text-small font-medium text-foreground">
                          {dream.title}
                        </h3>
                        <span className="shrink-0 text-[0.6875rem] text-subtle">
                          {formatDate(dream.dreamDate, locale, { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-small text-muted">{dream.excerpt}</p>
                    </Link>
                  </Card>
                ))}
              </div>
            </Section>
          ) : null}

          {results.symbols.length > 0 ? (
            <Section title={t('search.symbols')}>
              <div className="grid gap-3 sm:grid-cols-2">
                {results.symbols.map((symbol) => (
                  <Card key={symbol.slug} variant="interactive" padding="md">
                    <Link href={`/symbols/${symbol.slug}`} className="block">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="ruya-serif text-subheading text-foreground">
                          {symbol.canonicalName}
                        </h3>
                        <Badge variant="default">{symbol.category.toLowerCase()}</Badge>
                      </div>
                      <p className="mt-2 line-clamp-2 text-small text-muted">
                        {symbol.description}
                      </p>
                    </Link>
                  </Card>
                ))}
              </div>
            </Section>
          ) : null}

          {results.references.length > 0 ? (
            <Section title={t('search.references')}>
              <div className="space-y-2.5">
                {results.references.map((reference) => (
                  <Card key={reference.id} variant="default" padding="md">
                    <h3 className="text-small font-medium text-foreground">{reference.title}</h3>
                    <p className="mt-1 text-[0.6875rem] text-subtle">
                      {reference.author} · {reference.tradition}
                    </p>
                    <p className="mt-2 text-small italic text-muted">{reference.excerpt}</p>
                  </Card>
                ))}
              </div>
            </Section>
          ) : null}

          <div className="flex flex-wrap gap-2 border-t border-border pt-5">
            <Link
              href="/symbols"
              className="inline-flex items-center gap-1.5 text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              {t('nav.symbols')}
            </Link>
            <Link
              href="/interpret"
              className="inline-flex items-center gap-1.5 text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              {t('interpret.submit')}
            </Link>
          </div>
        </div>
      )}
    </Container>
  );
}
