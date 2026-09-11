import { DEFAULT_THEME_MODE, type ThemeMode } from './types';

/**
 * Database ↔ application theme mapping.
 *
 * The `ThemePreference` enum still carries the values the previous four-period
 * system used (`AUTOMATIC`, `DAWN`, `DAY`, `DUSK`, `NIGHT`). Rather than run a
 * destructive enum migration for a purely presentational change, stored values
 * are mapped onto the two modes RUYA now has:
 *
 *   NIGHT                              → dark
 *   AUTOMATIC, DAWN, DAY, DUSK         → light
 *
 * `DAY` and `NIGHT` are written for new choices because they are precisely the
 * light and dark token sets. No historical row is invalidated, and the column
 * can keep its existing default.
 */

const DARK_STORED_VALUE = 'NIGHT';
const LIGHT_STORED_VALUE = 'DAY';

export type StoredThemePreference = 'AUTOMATIC' | 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT';

export function parseThemePreference(value: string | null | undefined): ThemeMode {
  if (!value) return DEFAULT_THEME_MODE;
  return value.toUpperCase() === DARK_STORED_VALUE ? 'dark' : 'light';
}

export function serializeThemePreference(mode: ThemeMode): StoredThemePreference {
  return mode === 'dark' ? DARK_STORED_VALUE : LIGHT_STORED_VALUE;
}
