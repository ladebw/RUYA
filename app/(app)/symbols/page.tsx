import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader } from '@/components/layout/page-header';
import { SymbolSearch } from '@/features/symbols/symbol-search';
import { categoryDisplayName } from '@/features/symbols/categories';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getSymbolCategoryCounts, searchSymbols } from '@/services/symbols/service';
import { truncate } from '@/lib/utils';
import { getSetting } from '@/services/admin/settings';
import type { SymbolCategory } from '@prisma/client';

export const metadata: Metadata = { title: 'Symbols' };

export default async function SymbolsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  await requireUser('/symbols');
  const { t } = await getLocaleContext();
  const params = await searchParams;

  const query = params.q?.trim() ?? '';
  const category = params.category?.toUpperCase() ?? '';
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const pageSize = 24;

  const explorerEnabled = await getSetting('symbolExplorerEnabled');

  const [result, categoryCounts] = await Promise.all([
    searchSymbols({
      query,
      category: category.length > 0 ? (category as SymbolCategory) : null,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }),
    getSymbolCategoryCounts(),
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));
  const hasQuery = query.length > 0 || category.length > 0;

  const buildHref = (overrides: Record<string, string | null>): string => {
    const next = new URLSearchParams();
    if (query) next.set('q', query);
    if (category) next.set('category', category);
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    const target = next.toString();
    return target ? `/symbols?${target}` : '/symbols';
  };

  if (!explorerEnabled) {
    return (
      <Container size="default" className="py-6 sm:py-9">
        <PageHeader eyebrow={t('nav.symbols')} title={t('symbols.title')} description={t('symbols.subtitle')} />
        <div className="mt-6">
          <EmptyState
            icon={Compass}
            title={t('settings.maintenance')}
            description={t('settings.maintenanceBody')}
          />
        </div>
      </Container>
    );
  }

  return (
    <Container size="default" className="space-y-6 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.symbols')}
        title={t('symbols.title')}
        description={t('symbols.subtitle')}
      />

      <SymbolSearch initialQuery={query} />

      {categoryCounts.length > 0 ? (
        <section>
          <p className="ruya-eyebrow mb-2.5">{t('symbols.categories')}</p>
          <div className="ruya-rail">
            <Chip
              label={t('common.all')}
              href={buildHref({ category: null })}
              active={category.length === 0}
            />
            {categoryCounts.map((entry) => (
              <Chip
                key={entry.category}
                label={categoryDisplayName(entry.category)}
                href={buildHref({ category: entry.category })}
                active={category === entry.category}
                count={entry.count}
              />
            ))}
          </div>
        </section>
      ) : null}

      {result.symbols.length > 0 ? (
        <>
          <div className="ruya-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.symbols.map((symbol) => (
              <Card key={symbol.id} variant="interactive" padding="md">
                <Link href={`/symbols/${symbol.slug}`} className="block">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="ruya-serif text-heading text-foreground">
                      {symbol.canonicalName}
                    </h2>
                    <Badge variant="default">{categoryDisplayName(symbol.category)}</Badge>
                  </div>
                  <p className="mt-2 text-small leading-relaxed text-muted">
                    {truncate(symbol.description, 150)}
                  </p>
                  {symbol.meanings.length > 0 ? (
                    <p className="mt-3 text-[0.6875rem] uppercase tracking-[0.08em] text-subtle">
                      {symbol.meanings.length} {t('interpretation.traditions')}
                    </p>
                  ) : null}
                </Link>
              </Card>
            ))}
          </div>

          {totalPages > 1 ? (
            <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Pagination">
              {page > 1 ? (
                <Chip label={t('common.back')} href={buildHref({ page: String(page - 1) })} />
              ) : null}
              <span className="text-small tabular-nums text-subtle">
                {page} / {totalPages}
              </span>
              {page < totalPages ? (
                <Chip label={t('common.next')} href={buildHref({ page: String(page + 1) })} />
              ) : null}
            </nav>
          ) : null}
        </>
      ) : hasQuery ? (
        <EmptyState
          icon={Compass}
          title={t('symbols.noResultsTitle')}
          description={t('symbols.noResultsBody')}
          action={<Chip label={t('dreams.clearFilters')} href="/symbols" tone="muted" />}
        />
      ) : (
        <EmptyState
          icon={Compass}
          title={t('symbols.emptyTitle')}
          description={t('symbols.emptyBody')}
        />
      )}
    </Container>
  );
}
