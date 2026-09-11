/**
 * RUYA's appearance model.
 *
 * Two modes only. There is no automatic, time-based or ambient switching —
 * the reader chooses Light or Dark and RUYA stays there.
 */

export const THEME_MODES = ['light', 'dark'] as const;

export type ThemeMode = (typeof THEME_MODES)[number];

/** RUYA's canonical light appearance. */
export const DEFAULT_THEME_MODE: ThemeMode = 'light';

/** Used before a preference is known, and whenever storage is unavailable. */
export const FALLBACK_THEME_MODE: ThemeMode = DEFAULT_THEME_MODE;

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

export interface ThemeModeDescriptor {
  mode: ThemeMode;
  label: string;
  description: string;
}
