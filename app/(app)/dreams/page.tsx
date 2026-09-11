import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Container, PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { DreamCard } from '@/features/dreams/dream-card';
import { DreamFilters } from '@/features/dreams/dream-filters';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { listDreams } from '@/services/dreams/service';
import { getEmotionalPatterns, getRecurringSymbols } from '@/services/insights/service';

export const metadata: Metadata = { title: 'Dreams' };

const FILTER_VALUES = ['all', 'interpreted', 'journal', 'recurring', 'favorites'] as const;
type FilterValue = (typeof FILTER_VALUES)[number];

function parseFilter(value: string | undefined): FilterValue {
  return FILTER_VALUES.includes(value as FilterValue) ? (value as FilterValue) : 'all';
}

export default async function DreamsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser('/dreams');
  const { t, locale } = await getLocaleContext();
  const params = await searchParams;

  const get = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const filter = parseFilter(get('filter'));
  const page = Math.max(1, Number(get('page') ?? 1) || 1);
  const emotion = get('emotion') ?? null;
  const symbol = get('symbol') ?? null;
  const from = get('from');
  const to = get('to');
  const sortParam = get('sort');

  const sort: 'newest' | 'oldest' | 'longest' =
    sortParam === 'oldest' || sortParam === 'longest' ? sortParam : 'newest';

  const [result, emotions, symbols] = await Promise.all([
    listDreams(user.id, {
      filter,
      page,
      pageSize: 12,
      emotion,
      symbol,
      sort,
      from: from ? new Date(`${from}T00:00:00`) : null,
      to: to ? new Date(`${to}T23:59:59`) : null,
    }),
    getEmotionalPatterns(user.id, 180, 12),
    getRecurringSymbols(user.id, 180, 20),
  ]);

  const hasFilters = filter !== 'all' || Boolean(emotion || symbol || from || to);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  // Only offer symbols the dreamer has actually recorded.
  const symbolOptions = symbols.map((entry) => ({
    slug: entry.slug,
    canonicalName: entry.canonicalName,
  }));

  return (
    <Container size="default" className="space-y-6 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.dreams')}
        title={t('dreams.title')}
        description={t('dreams.subtitle')}
        actions={
          <Button asChild>
            <Link href="/interpret">
              <Sparkles className="size-4" aria-hidden="true" />
              {t('dreams.newDream')}
            </Link>
          </Button>
        }
      />

      {result.total > 0 || hasFilters ? (
        <DreamFilters
          emotions={emotions.map((entry) => entry.label)}
          symbols={symbolOptions}
          total={result.total}
        />
      ) : null}

      {result.dreams.length > 0 ? (
        <>
          <div className="ruya-stagger grid gap-3">
            {result.dreams.map((dream) => (
              <DreamCard key={dream.id} dream={dream} locale={locale} />
            ))}
          </div>

          {totalPages > 1 ? (
            <nav className="flex items-center justify-center gap-2 pt-2" aria-label="Pagination">
              {page > 1 ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/dreams?${buildQuery(params, page - 1)}`}>{t('common.back')}</Link>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" disabled>
                  {t('common.back')}
                </Button>
              )}

              <span className="text-small tabular-nums text-subtle">
                {page} / {totalPages}
              </span>

              {page < totalPages ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/dreams?${buildQuery(params, page + 1)}`}>{t('common.next')}</Link>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" disabled>
                  {t('common.next')}
                </Button>
              )}
            </nav>
          ) : null}
        </>
      ) : hasFilters ? (
        <EmptyState
          icon={BookMarked}
          title={t('dreams.emptyFilteredTitle')}
          description={t('dreams.emptyFilteredBody')}
          action={
            <Button asChild variant="secondary">
              <Link href="/dreams">{t('dreams.clearFilters')}</Link>
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={BookMarked}
          title={t('dreams.emptyTitle')}
          description={t('dreams.emptyBody')}
          action={
            <Button asChild>
              <Link href="/interpret">
                <Sparkles className="size-4" aria-hidden="true" />
                {t('dreams.newDream')}
              </Link>
            </Button>
          }
        />
      )}
    </Container>
  );
}

function buildQuery(
  params: Record<string, string | string[] | undefined>,
  page: number,
): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === 'page' || value === undefined) continue;
    next.set(key, Array.isArray(value) ? (value[0] ?? '') : value);
  }
  next.set('page', String(page));
  return next.toString();
}
