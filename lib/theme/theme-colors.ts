import type { TimeTheme } from './types';

/**
 * Values that cannot be expressed as CSS alone (browser/PWA chrome).
 * Keep in sync with `app/globals.css`.
 */
export const THEME_COLORS: Record<
  TimeTheme,
  { themeColor: string; colorScheme: 'light' | 'dark'; label: string }
> = {
  dawn: { themeColor: '#FDF6EE', colorScheme: 'light', label: 'Dawn' },
  day: { themeColor: '#FAF7F1', colorScheme: 'light', label: 'Day' },
  dusk: { themeColor: '#F6EFE3', colorScheme: 'light', label: 'Dusk' },
  night: { themeColor: '#0D0E12', colorScheme: 'dark', label: 'Night' },
};

/** Neutral brand tone for the static web app manifest. */
export const MANIFEST_THEME_COLOR = THEME_COLORS.day.themeColor;
export const MANIFEST_BACKGROUND_COLOR = THEME_COLORS.day.themeColor;
