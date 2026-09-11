/**
 * RUYA time-aware atmosphere — shared types.
 *
 * `TimeTheme` is the resolved atmosphere applied to the document.
 * `ThemePreference` is what the user chose in Profile → Appearance.
 *
 * These types are intentionally free of React so they can be unit tested and
 * reused on the server.
 */

export const TIME_THEMES = ['dawn', 'day', 'dusk', 'night'] as const;

export type TimeTheme = (typeof TIME_THEMES)[number];

export const THEME_PREFERENCES = ['automatic', ...TIME_THEMES] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'automatic';

/** Theme used when no clock information is available (e.g. SSR fallback). */
export const FALLBACK_TIME_THEME: TimeTheme = 'day';

export function isTimeTheme(value: unknown): value is TimeTheme {
  return typeof value === 'string' && (TIME_THEMES as readonly string[]).includes(value);
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value)
  );
}

export interface TimeThemePeriod {
  theme: TimeTheme;
  /** Local hour (inclusive) at which the period starts. */
  startHour: number;
  /** Textual range shown in settings, e.g. `05:00 – 07:59`. */
  rangeLabel: string;
  label: string;
  mood: string;
  description: string;
}
