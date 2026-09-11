import type { ThemeMode } from './types';

/**
 * Values that cannot be expressed as CSS alone (browser and PWA chrome).
 * Keep in sync with the token blocks in `app/globals.css`.
 */
export const THEME_COLORS: Record<
  ThemeMode,
  { themeColor: string; colorScheme: 'light' | 'dark' }
> = {
  light: { themeColor: '#FAF7F1', colorScheme: 'light' },
  dark: { themeColor: '#0D0E12', colorScheme: 'dark' },
};

/** Neutral brand tone for the static web app manifest. */
export const MANIFEST_THEME_COLOR = THEME_COLORS.light.themeColor;
export const MANIFEST_BACKGROUND_COLOR = THEME_COLORS.light.themeColor;
