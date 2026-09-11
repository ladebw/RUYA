import { THEME_MODES, type ThemeMode, type ThemeModeDescriptor } from './types';

/**
 * The two appearances.
 *
 * `swatch` values mirror the token block in `app/globals.css` so the
 * appearance cards can preview the real palette rather than an approximation.
 */
export const THEME_MODE_DESCRIPTORS: Record<ThemeMode, ThemeModeDescriptor> = {
  light: {
    mode: 'light',
    label: 'Light',
    description: 'Warm ivory surfaces with near-black text.',
  },
  dark: {
    mode: 'dark',
    label: 'Dark',
    description: 'Deep charcoal surfaces with soft off-white text.',
  },
};

/** Ordered for the appearance picker: Light first, as it is the default. */
export const ORDERED_THEME_MODES: readonly ThemeMode[] = ['light', 'dark'];

export const THEME_MODE_SWATCHES: Record<
  ThemeMode,
  { background: string; surface: string; text: string; accent: string }
> = {
  light: { background: '#FAF7F1', surface: '#FFFFFF', text: '#16150F', accent: '#B08A46' },
  dark: { background: '#0D0E12', surface: '#15171D', text: '#F2EFE8', accent: '#C9A961' },
};

/** The other mode — used by the header's quick toggle. */
export function oppositeThemeMode(mode: ThemeMode): ThemeMode {
  return mode === 'light' ? 'dark' : 'light';
}

export { THEME_MODES };
export type { ThemeMode };
