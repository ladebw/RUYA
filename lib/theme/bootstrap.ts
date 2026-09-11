import { THEME_COLORS } from './theme-colors';
import {
  DEFAULT_THEME_PREFERENCE,
  FALLBACK_TIME_THEME,
  THEME_PREFERENCES,
  type ThemePreference,
} from './types';

export const THEME_STORAGE_KEY = 'ruya.theme-preference';
export const THEME_ATTRIBUTE = 'data-theme';
export const THEME_PREFERENCE_ATTRIBUTE = 'data-theme-preference';
export const LOCALE_COOKIE_NAME = 'ruya.locale';

const RTL_LOCALES = ['ar', 'he', 'fa', 'ur'];

/**
 * Theme bootstrap.
 *
 * Runs inline in `<head>`, before the first paint, so opening RUYA at 23:30
 * never flashes a bright daylight screen. It writes only the resolved theme
 * onto `<html>`; React hydrates against the same values and the root element
 * is marked `suppressHydrationWarning`.
 *
 * Kept dependency-free and intentionally tiny.
 */
export function getThemeBootstrapScript(): string {
  const themes = JSON.stringify(THEME_COLORS);
  const preferences = JSON.stringify(THEME_PREFERENCES);
  const fallback = JSON.stringify(DEFAULT_THEME_PREFERENCE);
  const fallbackTheme = JSON.stringify(FALLBACK_TIME_THEME);

  return [
    '(function(){try{',
    `var KEY=${JSON.stringify(THEME_STORAGE_KEY)};`,
    `var COLORS=${themes};`,
    `var PREFS=${preferences};`,
    `var FALLBACK=${fallback};`,
    `var FALLBACK_THEME=${fallbackTheme};`,
    'var stored=null;',
    'try{stored=window.localStorage.getItem(KEY);}catch(e){stored=null;}',
    'var preference=PREFS.indexOf(stored)>=0?stored:FALLBACK;',
    'var hour=new Date().getHours();',
    "var automatic=hour>=5&&hour<8?'dawn':hour>=8&&hour<17?'day':hour>=17&&hour<20?'dusk':'night';",
    "var theme=preference==='automatic'?automatic:preference;",
    'var entry=COLORS[theme]||COLORS[FALLBACK_THEME];',
    'var root=document.documentElement;',
    `root.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},theme);`,
    `root.setAttribute(${JSON.stringify(THEME_PREFERENCE_ATTRIBUTE)},preference);`,
    "root.style.colorScheme=entry.colorScheme;",
    "var meta=document.querySelector('meta[name=\"theme-color\"]');",
    "if(meta){meta.setAttribute('content',entry.themeColor);}",
    // Locale is applied here too so an Arabic visitor never sees a flash of
    // left-to-right layout before React hydrates.
    `var localeCookie=document.cookie.match(new RegExp('(?:^|; )'+${JSON.stringify(LOCALE_COOKIE_NAME)}+'=([^;]*)'));`,
    "var locale=localeCookie?decodeURIComponent(localeCookie[1]):'en';",
    `if(${JSON.stringify(RTL_LOCALES)}.indexOf(locale)<0){locale='en';}`,
    "root.setAttribute('lang',locale);",
    "root.setAttribute('dir',locale==='ar'?'rtl':'ltr');",
    '}catch(e){}})();',
  ].join('');
}

/** Read the locally persisted preference. Client only. */
export function readStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return DEFAULT_THEME_PREFERENCE;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored !== null && (THEME_PREFERENCES as readonly string[]).includes(stored)
      ? (stored as ThemePreference)
      : DEFAULT_THEME_PREFERENCE;
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

/** True when this device already holds an explicit preference. */
export function hasStoredThemePreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Persist the preference locally. Never throws (private mode / storage full). */
export function writeStoredThemePreference(preference: ThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* storage unavailable — the in-memory preference still applies */
  }
}
