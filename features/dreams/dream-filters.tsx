'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

const FILTERS = [
  { value: 'all', labelKey: 'dreams.filterAll' },
  { value: 'interpreted', labelKey: 'dreams.filterInterpreted' },
  { value: 'journal', labelKey: 'dreams.filterJournal' },
  { value: 'recurring', labelKey: 'dreams.filterRecurring' },
  { value: 'favorites', labelKey: 'dreams.filterFavorites' },
] as const;

export interface DreamFiltersProps {
  emotions: string[];
  symbols: Array<{ slug: string; canonicalName: string }>;
  total: number;
}

/**
 * Journal filters. State lives in the URL so a filtered view is shareable,
 * bookmarkable and survives a refresh.
 */
export function DreamFilters({ emotions, symbols, total }: DreamFiltersProps) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [expanded, setExpanded] = useState(false);

  const activeFilter = params.get('filter') ?? 'all';
  const activeEmotion = params.get('emotion') ?? '';
  const activeSymbol = params.get('symbol') ?? '';
  const activeSort = params.get('sort') ?? 'newest';
  const hasExtra = Boolean(activeEmotion || activeSymbol || params.get('from') || params.get('to'));

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
      next.delete('page');
      router.push(`/dreams?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );

  return (
    <div className="space-y-3">
      <div className="ruya-rail">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setParam('filter', filter.value === 'all' ? null : filter.value)}
          >
            <Chip label={t(filter.labelKey)} active={activeFilter === filter.value} />
          </button>
        ))}

        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-small font-medium transition-colors',
            expanded || hasExtra
              ? 'border-accent/40 bg-accent-soft text-accent-strong'
              : 'border-border bg-surface text-muted hover:text-foreground',
          )}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          {t('dreams.filters')}
        </button>
      </div>

      {expanded ? (
        <div className="animate-ruya-fade-in rounded-ruya border border-border bg-surface p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('dreams.emotion')}>
              <Select
                value={activeEmotion}
                onChange={(event) => setParam('emotion', event.target.value)}
              >
                <option value="">{t('common.all')}</option>
                {emotions.map((emotion) => (
                  <option key={emotion} value={emotion}>
                    {emotion}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t('dreams.symbol')}>
              <Select
                value={activeSymbol}
                onChange={(event) => setParam('symbol', event.target.value)}
              >
                <option value="">{t('common.all')}</option>
                {symbols.map((symbol) => (
                  <option key={symbol.slug} value={symbol.slug}>
                    {symbol.canonicalName}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t('dreams.dateFrom')}>
              <Input
                type="date"
                defaultValue={params.get('from') ?? ''}
                onChange={(event) => setParam('from', event.target.value)}
              />
            </Field>

            <Field label={t('dreams.dateTo')}>
              <Input
                type="date"
                defaultValue={params.get('to') ?? ''}
                onChange={(event) => setParam('to', event.target.value)}
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="ruya-eyebrow">{t('common.more')}</span>
              <Select
                value={activeSort}
                onChange={(event) => setParam('sort', event.target.value)}
                className="h-9 w-auto"
                aria-label={t('common.more')}
              >
                <option value="newest">{t('dreams.sortNewest')}</option>
                <option value="oldest">{t('dreams.sortOldest')}</option>
                <option value="longest">{t('dreams.sortLongest')}</option>
              </Select>
            </div>

            {hasExtra || activeFilter !== 'all' ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => router.push('/dreams', { scroll: false })}
              >
                <X className="size-3.5" aria-hidden="true" />
                {t('dreams.clearFilters')}
              </Button>
            ) : (
              <p className="text-small text-subtle">{total}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
