// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  DEFAULT_THEME_MODE,
  FALLBACK_THEME_MODE,
  MANIFEST_THEME_COLOR,
  ORDERED_THEME_MODES,
  THEME_COLORS,
  THEME_MODES,
  THEME_MODE_DESCRIPTORS,
  THEME_MODE_SWATCHES,
  THEME_STORAGE_KEY,
  getThemeBootstrapScript,
  hasStoredThemeMode,
  isThemeMode,
  oppositeThemeMode,
  readStoredThemeMode,
  writeStoredThemeMode,
} from '@/lib/theme';
import { parseThemePreference, serializeThemePreference } from '@/lib/theme/preference-map';

afterEach(() => {
  window.localStorage.clear();
});

describe('the appearance model', () => {
  /**
   * RUYA has exactly two appearances and never changes on its own. The
   * time-of-day system (automatic, dawn, day, dusk, night) was removed
   * deliberately, so this is the guard against it creeping back.
   */
  it('has exactly two modes', () => {
    expect(THEME_MODES).toEqual(['light', 'dark']);
    expect(ORDERED_THEME_MODES).toEqual(['light', 'dark']);
  });

  it('defaults to light', () => {
    expect(DEFAULT_THEME_MODE).toBe('light');
    expect(FALLBACK_THEME_MODE).toBe('light');
  });

  it('validates mode values', () => {
    expect(isThemeMode('light')).toBe(true);
    expect(isThemeMode('dark')).toBe(true);
    for (const removed of ['automatic', 'dawn', 'day', 'dusk', 'night', '', null, undefined, 7]) {
      expect(isThemeMode(removed)).toBe(false);
    }
  });

  it('describes both modes', () => {
    for (const mode of THEME_MODES) {
      expect(THEME_MODE_DESCRIPTORS[mode].label).toBeTruthy();
      expect(THEME_MODE_DESCRIPTORS[mode].description).toBeTruthy();
      expect(THEME_MODE_SWATCHES[mode].background).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(THEME_MODE_SWATCHES[mode].accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }

    expect(THEME_MODE_DESCRIPTORS.light.label).toBe('Light');
    expect(THEME_MODE_DESCRIPTORS.dark.label).toBe('Dark');
  });

  it('reports the right color-scheme and chrome colour per mode', () => {
    expect(THEME_COLORS.light.colorScheme).toBe('light');
    expect(THEME_COLORS.dark.colorScheme).toBe('dark');
    expect(THEME_COLORS.light.themeColor).not.toBe(THEME_COLORS.dark.themeColor);
    expect(MANIFEST_THEME_COLOR).toBe(THEME_COLORS.light.themeColor);
  });

  it('toggles between the two modes', () => {
    expect(oppositeThemeMode('light')).toBe('dark');
    expect(oppositeThemeMode('dark')).toBe('light');
  });
});

describe('theme bootstrap', () => {
  const script = getThemeBootstrapScript();

  it('never consults the clock', () => {
    // The whole point of the simplification: no hour of the day is read.
    expect(script).not.toMatch(/getHours/);
    expect(script).not.toMatch(/new Date/);
    expect(script).not.toMatch(/automatic/i);
  });

  it('resolves the mode from local storage with a safe fallback', () => {
    expect(script).toContain(THEME_STORAGE_KEY);
    expect(script).toContain('"light"');
    expect(script).toMatch(/MODES\.indexOf\(stored\)/);
  });

  it('sets the document attributes before paint', () => {
    expect(script).toContain('data-theme');
    expect(script).toContain('setAttribute');
    expect(script).toContain('root.style.colorScheme');
    expect(script).toContain('theme-color');
  });

  it('still applies locale and direction, so Arabic never flashes LTR', () => {
    expect(script).toContain("root.setAttribute('dir'");
    expect(script).toContain("root.setAttribute('lang'");
    expect(script).toMatch(/rtl/);
  });

  it('migrates a legacy time-of-day preference rather than ignoring it', () => {
    expect(script).toContain('ruya.theme-preference');
    expect(script).toMatch(/legacy==="night"\?"dark":"light"/);
  });

  it('is self-contained and cheap', () => {
    expect(script.startsWith('(function(){try{')).toBe(true);
    expect(script.length).toBeLessThan(2200);
  });
});

describe('local persistence', () => {
  it('round-trips a chosen mode', () => {
    expect(hasStoredThemeMode()).toBe(false);
    expect(readStoredThemeMode()).toBe('light');

    writeStoredThemeMode('dark');
    expect(hasStoredThemeMode()).toBe(true);
    expect(readStoredThemeMode()).toBe('dark');

    writeStoredThemeMode('light');
    expect(readStoredThemeMode()).toBe('light');
  });

  it('ignores a stored value that is not a mode', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dusk');
    expect(readStoredThemeMode()).toBe('light');
  });
});

describe('account preference mapping', () => {
  it('maps the retired time-of-day values onto the two modes', () => {
    expect(parseThemePreference('NIGHT')).toBe('dark');
    expect(parseThemePreference('night')).toBe('dark');
    expect(parseThemePreference('DAY')).toBe('light');
    expect(parseThemePreference('DAWN')).toBe('light');
    expect(parseThemePreference('DUSK')).toBe('light');
    expect(parseThemePreference('AUTOMATIC')).toBe('light');
  });

  it('falls back to light for missing or unknown values', () => {
    expect(parseThemePreference(null)).toBe('light');
    expect(parseThemePreference(undefined)).toBe('light');
    expect(parseThemePreference('')).toBe('light');
    expect(parseThemePreference('nonsense')).toBe('light');
  });

  it('writes the token set that corresponds to the chosen mode', () => {
    expect(serializeThemePreference('light')).toBe('DAY');
    expect(serializeThemePreference('dark')).toBe('NIGHT');
  });

  it('round-trips through storage without changing meaning', () => {
    for (const mode of THEME_MODES) {
      expect(parseThemePreference(serializeThemePreference(mode))).toBe(mode);
    }
  });
});