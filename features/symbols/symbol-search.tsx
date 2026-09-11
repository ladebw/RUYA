'use client';

import { Search, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Input } from '@/components/ui/input';
import { useT } from '@/features/i18n/i18n-provider';

/**
 * Symbol search box.
 * Debounced, and synced to the URL so results are shareable.
 */
export function SymbolSearch({ initialQuery = '' }: { initialQuery?: string }) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [value, setValue] = useState(initialQuery);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (value.trim().length === 0) next.delete('q');
      else next.set('q', value.trim());
      next.delete('page');

      const target = next.toString();
      router.replace(target ? `/symbols?${target}` : '/symbols', { scroll: false });
    }, 260);

    return () => window.clearTimeout(timer);
    // `params` is intentionally excluded: it changes as a result of this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle"
        aria-hidden="true"
      />
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t('symbols.searchPlaceholder')}
        aria-label={t('symbols.title')}
        className="h-12 ps-10 pe-10 text-subheading"
        autoComplete="off"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => setValue('')}
          aria-label={t('common.close')}
          className="absolute end-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface-sunken hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
