'use client';

import { Check } from 'lucide-react';

import { useT } from '@/features/i18n/i18n-provider';
import { useTheme } from '@/features/theme/theme-provider';
import {
  ORDERED_THEME_MODES,
  THEME_MODE_SWATCHES,
  type ThemeMode,
} from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * Profile → Appearance.
 *
 * Two choices, Light and Dark, each previewing the real palette. The layout is
 * the same large-card selector RUYA has always used — only the number of
 * options changed. There is no automatic option, because RUYA no longer
 * changes appearance on its own.
 */
export function ThemePreferencePicker() {
  const t = useT();
  const { mode, setMode } = useTheme();

  const labelFor = (value: ThemeMode) => (value === 'light' ? t('theme.light') : t('theme.dark'));
  const descriptionFor = (value: ThemeMode) =>
    value === 'light' ? t('theme.lightDescription') : t('theme.darkDescription');

  return (
    <div className="space-y-4">
      <p className="text-small text-muted">{t('theme.sectionDescription')}</p>

      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t('theme.label')}>
        {ORDERED_THEME_MODES.map((value) => {
          const selected = mode === value;
          const swatch = THEME_MODE_SWATCHES[value];

          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setMode(value)}
              className={cn(
                'group flex flex-col gap-3 rounded-ruya-lg border p-3.5 text-start transition-all duration-200 ease-ruya-soft',
                selected
                  ? 'border-accent bg-surface-elevated shadow-ruya-sm'
                  : 'border-border bg-surface hover:border-border-strong',
              )}
            >
              {/* Miniature preview of the appearance */}
              <span
                className="flex h-20 w-full items-end gap-1.5 overflow-hidden rounded-ruya border border-border/60 p-2"
                style={{ backgroundColor: swatch.background }}
                aria-hidden="true"
              >
                <span
                  className="h-full flex-1 rounded-[4px] border border-black/5"
                  style={{ backgroundColor: swatch.surface }}
                />
                <span className="flex flex-1 flex-col gap-1.5">
                  <span
                    className="h-1.5 w-3/4 rounded-full"
                    style={{ backgroundColor: swatch.text, opacity: 0.7 }}
                  />
                  <span className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: swatch.accent }} />
                  <span
                    className="h-1.5 w-2/3 rounded-full"
                    style={{ backgroundColor: swatch.text, opacity: 0.3 }}
                  />
                </span>
              </span>

              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block text-subheading font-medium text-foreground">
                    {labelFor(value)}
                  </span>
                  <span className="mt-1 block text-small text-muted">{descriptionFor(value)}</span>
                </span>

                <span
                  className={cn(
                    'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                    // Matches the checkbox and chip selected states: a solid
                    // primary fill with its paired foreground, which clears AA
                    // in both themes. Gold on gold did not.
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border-strong',
                  )}
                  aria-hidden="true"
                >
                  {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
