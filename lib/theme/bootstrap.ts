import { THEME_COLORS } from './theme-colors';
import {
  DEFAULT_THEME_MODE,
  FALLBACK_THEME_MODE,
  THEME_MODES,
  type ThemeMode,
} from './types';

export const THEME_STORAGE_KEY = 'ruya.theme-mode';
/** Removed in the Light/Dark simplification; read once, then dropped. */
export const LEGACY_THEME_STORAGE_KEY = 'ruya.theme-preference';
export const THEME_ATTRIBUTE = 'data-theme';
export const THEME_PREFERENCE_ATTRIBUTE = 'data-theme-preference';
export const LOCALE_COOKIE_NAME = 'ruya.locale';

const RTL_LOCALES = ['ar', 'he', 'fa', 'ur'];

/**
 * Theme bootstrap.
 *
 * Runs inline in `<head>`, before the first paint, so the reader never sees a
 * flash of the wrong appearance. It reads only a locally stored choice — no
 * clock, no network, no account lookup, so it also works offline.
 *
 * Kept dependency-free and intentionally tiny.
 */
export function getThemeBootstrapScript(): string {
  const modes = JSON.stringify(THEME_MODES);
  const colors = JSON.stringify(THEME_COLORS);
  const fallback = JSON.stringify(FALLBACK_THEME_MODE);

  return [
    '(function(){try{',
    `var KEY=${JSON.stringify(THEME_STORAGE_KEY)};`,
    `var LEGACY=${JSON.stringify(LEGACY_THEME_STORAGE_KEY)};`,
    `var MODES=${modes};`,
    `var COLORS=${colors};`,
    `var FALLBACK=${fallback};`,
    'var stored=null;',
    'try{',
    // A visitor from the old build may still hold a time-of-day preference.
    'var legacy=window.localStorage.getItem(LEGACY);',
    'if(legacy){stored=legacy==="night"?"dark":"light";window.localStorage.setItem(KEY,stored);window.localStorage.removeItem(LEGACY);}',
    'else{stored=window.localStorage.getItem(KEY);}',
    '}catch(e){stored=null;}',
    'var mode=MODES.indexOf(stored)>=0?stored:FALLBACK;',
    'var entry=COLORS[mode]||COLORS[FALLBACK];',
    'var root=document.documentElement;',
    `root.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},mode);`,
    `root.setAttribute(${JSON.stringify(THEME_PREFERENCE_ATTRIBUTE)},mode);`,
    'root.style.colorScheme=entry.colorScheme;',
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

/** Read the locally persisted mode. Client only. */
export function readStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME_MODE;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored !== null && (THEME_MODES as readonly string[]).includes(stored)
      ? (stored as ThemeMode)
      : DEFAULT_THEME_MODE;
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

/** True when this device already holds an explicit choice. */
export function hasStoredThemeMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Persist the mode locally. Never throws (private mode / storage full). */
export function writeStoredThemeMode(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    /* storage unavailable — the in-memory choice still applies */
  }
}
