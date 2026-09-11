'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  DEFAULT_THEME_MODE,
  FALLBACK_THEME_MODE,
  THEME_COLORS,
  THEME_PREFERENCE_ATTRIBUTE,
  isThemeMode,
  hasStoredThemeMode,
  readStoredThemeMode,
  writeStoredThemeMode,
  type ThemeMode,
} from '@/lib/theme';

/** Duration of the appearance cross-fade; slightly longer than the CSS 720ms. */
const TRANSITION_WINDOW_MS = 900;

export interface ThemeContextValue {
  /** The appearance currently painted. */
  mode: ThemeMode;
  /** Choose Light or Dark. Applied instantly and persisted. */
  setMode: (mode: ThemeMode) => void;
  /** The other mode, for a quick toggle. */
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readDomMode(): ThemeMode | null {
  if (typeof document === 'undefined') return null;
  const value = document.documentElement.getAttribute('data-theme');
  return isThemeMode(value) ? value : null;
}

/**
 * Writes the appearance to the document.
 *
 * The `ruya-theme-transition` class is only present for a short window around a
 * genuine change, so the DOM-wide colour transition never interferes with
 * hover/press feedback the rest of the time.
 */
function applyMode(mode: ThemeMode, animate: boolean, clearTimer: { current: number | null }): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const previous = root.getAttribute('data-theme');
  const changed = previous !== null && previous !== mode;

  if (changed && animate) {
    root.classList.add('ruya-theme-transition');
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      root.classList.remove('ruya-theme-transition');
      clearTimer.current = null;
    }, TRANSITION_WINDOW_MS);
  }

  root.setAttribute('data-theme', mode);
  root.setAttribute(THEME_PREFERENCE_ATTRIBUTE, mode);
  root.style.colorScheme = THEME_COLORS[mode].colorScheme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[mode].themeColor);
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** Mode stored on the account, reconciled after mount. */
  accountMode?: ThemeMode | null;
  /** Persists the mode server-side. Absent for signed-out visitors. */
  onPersistMode?: (mode: ThemeMode) => void | Promise<void>;
}

/**
 * Appearance provider.
 *
 * There is no scheduler and no clock: RUYA paints exactly the mode the reader
 * chose, and keeps painting it. The bootstrap script has already applied it
 * before first paint, so the initial client state is read from the document
 * rather than guessed.
 */
export function ThemeProvider({ children, accountMode = null, onPersistMode }: ThemeProviderProps) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    if (typeof document !== 'undefined') {
      return readDomMode() ?? readStoredThemeMode();
    }
    return DEFAULT_THEME_MODE;
  });

  const transitionTimer = useRef<number | null>(null);
  const reconciled = useRef(false);

  /** Adopt the account's choice only when this device has none. */
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;

    if (typeof window === 'undefined') return;
    if (!accountMode) return;

    if (!hasStoredThemeMode()) {
      setModeState(accountMode);
      writeStoredThemeMode(accountMode);
      return;
    }

    // A local choice exists; make sure the account catches up quietly.
    const stored = readStoredThemeMode();
    if (stored !== accountMode) void onPersistMode?.(stored);
  }, [accountMode, onPersistMode]);

  useEffect(() => {
    applyMode(mode, true, transitionTimer);
  }, [mode]);

  useEffect(() => {
    const timer = transitionTimer;
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const setMode = useCallback(
    (next: ThemeMode) => {
      writeStoredThemeMode(next);
      setModeState(next);
      if (onPersistMode) {
        void Promise.resolve(onPersistMode(next)).catch(() => {
          /* the local choice already applied; the account copy can retry */
        });
      }
    },
    [onPersistMode],
  );

  const toggleMode = useCallback(() => {
    setMode(mode === 'light' ? 'dark' : 'light');
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, setMode, toggleMode }),
    [mode, setMode, toggleMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const FALLBACK_CONTEXT: ThemeContextValue = {
  mode: FALLBACK_THEME_MODE,
  setMode: () => undefined,
  toggleMode: () => undefined,
};

/**
 * Read the current appearance. Safe outside a provider (marketing previews,
 * isolated component tests) — it then reports the mode painted on `<html>`.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context) return context;
  return { ...FALLBACK_CONTEXT, mode: readDomMode() ?? FALLBACK_THEME_MODE };
}
