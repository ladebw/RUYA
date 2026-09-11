import type { ThemePreference } from '@/lib/theme';
import { isThemePreference } from '@/lib/theme';

/**
 * The database stores the atmosphere preference as an upper-case enum
 * (`AUTOMATIC`, `DAWN`, …) while the client-side theme system uses lower-case
 * values. This keeps the translation in one place.
 */
export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (!value) return 'automatic';
  const lower = value.toLowerCase();
  return isThemePreference(lower) ? lower : 'automatic';
}

export function serializeThemePreference(
  preference: ThemePreference,
): 'AUTOMATIC' | 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT' {
  return preference.toUpperCase() as 'AUTOMATIC' | 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT';
}
