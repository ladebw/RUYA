'use client';

import { Loader2, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useT } from '@/features/i18n/i18n-provider';
import { formatDate } from '@/lib/utils';
import type { UnifiedSearchResults } from '@/services/search/service';

type SearchPayload = Omit<UnifiedSearchResults, 'dreams'> & {
  dreams: Array<{ id: string; title: string; excerpt: string; dreamDate: string }>;
};

/**
 * Quick search over dreams, symbols and references.
 *
 * Results are fetched from a server route that enforces ownership for dreams,
 * so a search can only ever surface the signed-in user's own entries.
 */
export function QuickSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      // Focus after the dialog's open animation begins.
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
    setQuery('');
    setResults(null);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('search failed');
        const data = (await response.json()) as SearchPayload;
        setResults(data);
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const go = useCallback(
    (href: string) => {
      onOpenChange(false);
      router.push(href);
    },
    [onOpenChange, router],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent placement="bottom" showClose={false} className="p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">{t('search.title')}</DialogTitle>

        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="size-4 shrink-0 text-subtle" aria-hidden="true" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search.placeholder')}
            aria-label={t('search.title')}
            className="h-9 border-0 bg-transparent px-0 shadow-none focus:ring-0"
            autoComplete="off"
          />
          {loading ? <Loader2 className="size-4 animate-spin text-subtle" aria-hidden="true" /> : null}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={t('common.close')}
            className="flex size-8 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface-sunken hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[55dvh] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-3 py-6 text-center text-small text-subtle">{t('search.hint')}</p>
          ) : null}

          {results && results.total === 0 && query.trim().length >= 2 ? (
            <div className="px-3 py-6 text-center">
              <p className="text-small font-medium text-foreground">{t('search.noResults')}</p>
              <p className="mt-1 text-small text-subtle">{t('search.noResultsBody')}</p>
            </div>
          ) : null}

          {results && results.dreams.length > 0 ? (
            <section className="mb-2">
              <p className="ruya-eyebrow px-3 py-2">{t('search.dreams')}</p>
              <ul>
                {results.dreams.map((dream) => (
                  <li key={dream.id}>
                    <button
                      type="button"
                      onClick={() => go(`/dreams/${dream.id}`)}
                      className="w-full rounded-ruya px-3 py-2.5 text-start transition-colors hover:bg-surface-sunken"
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-small font-medium text-foreground">
                          {dream.title}
                        </span>
                        <span className="shrink-0 text-[0.6875rem] text-subtle">
                          {formatDate(dream.dreamDate, 'en', { day: 'numeric', month: 'short' })}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-small text-muted">
                        {dream.excerpt}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {results && results.symbols.length > 0 ? (
            <section className="mb-2">
              <p className="ruya-eyebrow px-3 py-2">{t('search.symbols')}</p>
              <ul>
                {results.symbols.map((symbol) => (
                  <li key={symbol.slug}>
                    <button
                      type="button"
                      onClick={() => go(`/symbols/${symbol.slug}`)}
                      className="flex w-full items-start gap-3 rounded-ruya px-3 py-2.5 text-start transition-colors hover:bg-surface-sunken"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-small font-medium text-foreground">
                          {symbol.canonicalName}
                        </span>
                        <span className="mt-0.5 line-clamp-1 block text-small text-muted">
                          {symbol.description}
                        </span>
                      </span>
                      <Badge variant="default">{symbol.category.toLowerCase()}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {results && results.references.length > 0 ? (
            <section>
              <p className="ruya-eyebrow px-3 py-2">{t('search.references')}</p>
              <ul>
                {results.references.map((reference) => (
                  <li key={reference.id}>
                    <Link
                      href={`/symbols?reference=${reference.id}`}
                      onClick={() => onOpenChange(false)}
                      className="block rounded-ruya px-3 py-2.5 transition-colors hover:bg-surface-sunken"
                    >
                      <span className="block truncate text-small font-medium text-foreground">
                        {reference.title}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-small text-muted">
                        {reference.author} · {reference.excerpt}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
