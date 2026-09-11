'use client';

import { Check, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { useT } from '@/features/i18n/i18n-provider';
import { useTheme } from '@/features/theme/theme-provider';
import { ORDERED_TIME_THEMES, TIME_THEME_PERIODS, type TimeTheme, type ThemePreference } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEME_ICONS: Record<TimeTheme, typeof Sun> = {
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  night: Moon,
};

/** Swatch colours mirroring the token values in globals.css for the preview. */
const SWATCHES: Record<TimeTheme, { background: string; surface: string; text: string; accent: string }> = {
  dawn: { background: '#FDF6EE', surface: '#FFFCF8', text: '#1A1512', accent: '#B4864A' },
  day: { background: '#FAF7F1', surface: '#FFFFFF', text: '#16150F', accent: '#B08A46' },
  dusk: { background: '#F6EFE3', surface: '#FDF9F1', text: '#1B1710', accent: '#A9762F' },
  night: { background: '#0D0E12', surface: '#15171D', text: '#F2EFE8', accent: '#C9A961' },
};

/**
 * Profile → Appearance.
 *
 * A manual choice stays fixed until the dreamer returns to Automatic. The
 * preference is written locally first and synced to the account afterwards.
 */
export function ThemePreferencePicker() {
  const t = useT();
  const { preference, setPreference, theme, isAutomatic } = useTheme();

  const activePeriod = TIME_THEME_PERIODS[theme];

  const options: Array<{
    value: ThemePreference;
    label: string;
    description: string;
    previewTheme: TimeTheme | null;
  }> = [
    {
      value: 'automatic',
      label: t('theme.automatic'),
      description: t('theme.automaticDescription'),
      previewTheme: null,
    },
    ...ORDERED_TIME_THEMES.map((item) => ({
      value: item as ThemePreference,
      label: t(`theme.${item}`),
      description: t(`theme.${item}Description`),
      previewTheme: item,
    })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-small text-muted">{t('theme.sectionDescription')}</p>
        <p className="text-[0.6875rem] text-subtle">
          {t('theme.currentlyActive', { theme: activePeriod.label })}
        </p>
      </div>

      <div
        className="grid gap-3 sm:grid-cols-2"
        role="radiogroup"
        aria-label={t('theme.label')}
      >
        {options.map((option) => {
          const selected = preference === option.value;
          const previewTheme = option.previewTheme ?? theme;
          const swatch = SWATCHES[previewTheme];

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPreference(option.value)}
              className={cn(
                'group relative flex flex-col gap-3 rounded-ruya-lg border p-3.5 text-start transition-all duration-200 ease-ruya-soft',
                selected
                  ? 'border-accent bg-surface-elevated shadow-ruya-sm'
                  : 'border-border bg-surface hover:border-border-strong',
              )}
            >
              {/* Miniature preview of the atmosphere */}
              <span
                className="flex h-16 w-full items-end gap-1.5 overflow-hidden rounded-ruya border border-border/60 p-2"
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
                  <span
                    className="h-1.5 w-1/2 rounded-full"
                    style={{ backgroundColor: swatch.accent }}
                  />
                  <span
                    className="h-1.5 w-2/3 rounded-full"
                    style={{ backgroundColor: swatch.text, opacity: 0.3 }}
                  />
                </span>
              </span>

              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    {option.value === 'automatic' ? (
                      <Sparkles className="size-3.5 text-accent-strong" aria-hidden="true" />
                    ) : (
                      (() => {
                        const Icon = THEME_ICONS[previewTheme];
                        return <Icon className="size-3.5 text-accent-strong" aria-hidden="true" />;
                      })()
                    )}
                    <span className="text-subheading font-medium text-foreground">
                      {option.label}
                    </span>
                  </span>
                  <span className="mt-1 block text-small text-muted">{option.description}</span>
                </span>

                <span
                  className={cn(
                    'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                    selected ? 'border-accent bg-accent text-background' : 'border-border-strong',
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

      {isAutomatic ? (
        <Card variant="sunken" padding="sm">
          <p className="text-[0.6875rem] leading-relaxed text-subtle">
            {activePeriod.label} · {activePeriod.rangeLabel} · {activePeriod.mood}
          </p>
        </Card>
      ) : (
        <Card variant="sunken" padding="sm">
          <p className="text-[0.6875rem] leading-relaxed text-subtle">
            {t('theme.automaticDescription')}
          </p>
        </Card>
      )}
    </div>
  );
}
