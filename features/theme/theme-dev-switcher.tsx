'use client';

import { Moon, Sunrise, Sunset, Sun, Wand2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { ORDERED_TIME_THEMES, TIME_THEME_PERIODS, type TimeTheme } from '@/lib/theme';
import { useTheme } from '@/features/theme/theme-provider';

const ICONS: Record<TimeTheme, typeof Sun> = {
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  night: Moon,
};

/**
 * Development-only atmosphere preview.
 *
 * Rendered exclusively when `NODE_ENV !== 'production'` (see
 * `ThemeProviderRoot`), so it can never ship to users. Lets a developer pin
 * each of the four atmospheres for visual QA regardless of the clock.
 */
export function ThemeDevSwitcher() {
  const { preference, setPreference, theme } = useTheme();

  return (
    <div className="pointer-events-auto fixed bottom-3 start-3 z-[90] hidden md:block">
      <div className="flex items-center gap-1 rounded-full border border-border bg-surface-elevated/95 p-1 shadow-ruya-lg backdrop-blur">
        <span className="ps-2 pe-1 text-micro font-medium uppercase tracking-[0.14em] text-subtle">
          Dev
        </span>

        <button
          type="button"
          onClick={() => setPreference('automatic')}
          title="Follow local time (automatic)"
          aria-pressed={preference === 'automatic'}
          className={cn(
            'flex size-7 items-center justify-center rounded-full transition-colors',
            preference === 'automatic'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted hover:bg-surface-sunken hover:text-foreground',
          )}
        >
          <Wand2 className="size-3.5" />
        </button>

        {ORDERED_TIME_THEMES.map((item) => {
          const Icon = ICONS[item];
          const active = preference === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setPreference(item)}
              title={`${TIME_THEME_PERIODS[item].label} (${TIME_THEME_PERIODS[item].rangeLabel})`}
              aria-pressed={active}
              className={cn(
                'flex size-7 items-center justify-center rounded-full transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted hover:bg-surface-sunken hover:text-foreground',
              )}
            >
              <Icon className="size-3.5" />
            </button>
          );
        })}

        <span className="px-2 text-micro tabular-nums text-subtle" aria-live="polite">
          {TIME_THEME_PERIODS[theme].label}
        </span>
      </div>
    </div>
  );
}
