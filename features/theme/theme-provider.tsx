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
  FALLBACK_TIME_THEME,
  TIME_THEME_PERIODS,
  THEME_COLORS,
  THEME_PREFERENCE_ATTRIBUTE,
  THEME_STORAGE_KEY,
  getTimeTheme,
  getTimeThemeForHour,
  isThemePreference,
  msUntilNextThemeBoundary,
  readStoredThemePreference,
  resolveTheme,
  writeStoredThemePreference,
  type ThemePreference,
  type TimeTheme,
} from '@/lib/theme';

/** Duration of the atmosphere cross-fade; slightly longer than the CSS 720ms. */
const TRANSITION_WINDOW_MS = 900;

export interface ThemeContextValue {
  /** The atmosphere currently painted. */
  theme: TimeTheme;
  /** What the user chose (may be `automatic`). */
  preference: ThemePreference;
  /** True when the atmosphere follows the device clock. */
  isAutomatic: boolean;
  /** Change the preference; applied instantly and persisted. */
  setPreference: (preference: ThemePreference) => void;
  /** Local-time hour the provider last evaluated, for contextual copy. */
  currentHour: number;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readDomTheme(): TimeTheme | null {
  if (typeof document === 'undefined') return null;
  const value = document.documentElement.getAttribute('data-theme');
  return value === 'dawn' || value === 'day' || value === 'dusk' || value === 'night'
    ? value
    : null;
}

function readBrowserHour(): number {
  return typeof window === 'undefined' ? 12 : new Date().getHours();
}

/**
 * Writes the atmosphere to the document.
 *
 * The `ruya-theme-transition` class is only present for a short window around a
 * genuine change, so the DOM-wide colour transition never interferes with
 * hover/press feedback the rest of the time.
 */
function applyTheme(
  theme: TimeTheme,
  preference: ThemePreference,
  animate: boolean,
  clearTimer: { current: number | null },
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const previous = root.getAttribute('data-theme');
  const changed = previous !== null && previous !== theme;

  if (changed && animate) {
    root.classList.add('ruya-theme-transition');
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      root.classList.remove('ruya-theme-transition');
      clearTimer.current = null;
    }, TRANSITION_WINDOW_MS);
  }

  root.setAttribute('data-theme', theme);
  root.setAttribute(THEME_PREFERENCE_ATTRIBUTE, preference);
  root.style.colorScheme = THEME_COLORS[theme].colorScheme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[theme].themeColor);
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** Preference stored on the user's account, reconciled after mount. */
  accountPreference?: ThemePreference | null;
  /** Persists the preference server-side. Absent for signed-out visitors. */
  onPersistPreference?: (preference: ThemePreference) => void | Promise<void>;
}

export function ThemeProvider({
  children,
  accountPreference = null,
  onPersistPreference,
}: ThemeProviderProps) {
  // The bootstrap script has already painted the correct atmosphere, so the
  // initial client state is read from the DOM rather than guessed.
  const [theme, setTheme] = useState<TimeTheme>(() => readDomTheme() ?? FALLBACK_TIME_THEME);
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'automatic';
    const attribute = document.documentElement.getAttribute(THEME_PREFERENCE_ATTRIBUTE);
    if (isThemePreference(attribute)) return attribute;
    return readStoredThemePreference();
  });
  const [currentHour, setCurrentHour] = useState<number>(readBrowserHour);

  const transitionTimer = useRef<number | null>(null);
  const reconciled = useRef(false);

  /**
   * Recompute and apply. Called on mount, at every period boundary, and
   * whenever the tab regains visibility/focus (which also covers device
   * resume and timezone changes while travelling).
   */
  const sync = useCallback(
    (options: { animate: boolean }) => {
      const now = new Date();
      const nextTheme = resolveTheme(preference, now);
      const hour = now.getHours();

      setCurrentHour((previous) => (previous === hour ? previous : hour));
      setTheme((previous) => {
        if (previous !== nextTheme) {
          applyTheme(nextTheme, preference, options.animate, transitionTimer);
        } else {
          applyTheme(nextTheme, preference, false, transitionTimer);
        }
        return previous === nextTheme ? previous : nextTheme;
      });
    },
    [preference],
  );

  // Reconcile the local preference with the account's, local first.
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;

    if (typeof window === 'undefined') return;

    const storedRaw = (() => {
      try {
        return window.localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        return null;
      }
    })();

    if (storedRaw === null && accountPreference !== null) {
      setPreferenceState(accountPreference);
      writeStoredThemePreference(accountPreference);
      return;
    }

    // A local choice exists; make sure the account catches up quietly.
    if (
      storedRaw !== null &&
      isThemePreference(storedRaw) &&
      accountPreference !== null &&
      storedRaw !== accountPreference
    ) {
      void onPersistPreference?.(storedRaw);
    }
  }, [accountPreference, onPersistPreference]);

  // Apply immediately whenever the preference changes.
  useEffect(() => {
    sync({ animate: true });
  }, [sync]);

  /**
   * Efficient scheduler — one timer aimed at the next boundary. No polling.
   * Only runs while the atmosphere is automatic.
   */
  useEffect(() => {
    if (preference !== 'automatic') return;

    let timer: number | null = null;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled) return;
      if (timer !== null) window.clearTimeout(timer);
      // +250ms so the boundary is already in the past when we re-evaluate.
      const delay = Math.max(1_000, msUntilNextThemeBoundary(new Date()) + 250);
      timer = window.setTimeout(() => {
        sync({ animate: true });
        scheduleNext();
      }, delay);
    };

    scheduleNext();

    const handleWake = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      sync({ animate: true });
      scheduleNext();
    };

    const handleTimezoneChange = () => {
      sync({ animate: true });
      scheduleNext();
    };

    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', handleWake);
    window.addEventListener('pageshow', handleWake);
    window.addEventListener('online', handleWake);
    // Chromium-only; harmless where unsupported.
    window.addEventListener('timezonechange', handleTimezoneChange);

    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('pageshow', handleWake);
      window.removeEventListener('online', handleWake);
      window.removeEventListener('timezonechange', handleTimezoneChange);
    };
  }, [preference, sync]);

  useEffect(() => {
    const timer = transitionTimer;
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    };
  }, []);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      writeStoredThemePreference(next);
      setPreferenceState(next);
      if (onPersistPreference) {
        void Promise.resolve(onPersistPreference(next)).catch(() => {
          /* the local preference already applied; sync can retry later */
        });
      }
    },
    [onPersistPreference],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preference,
      isAutomatic: preference === 'automatic',
      setPreference,
      currentHour,
    }),
    [theme, preference, setPreference, currentHour],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const FALLBACK_CONTEXT: ThemeContextValue = {
  theme: FALLBACK_TIME_THEME,
  preference: 'automatic',
  isAutomatic: true,
  setPreference: () => undefined,
  currentHour: 12,
};

/**
 * Read the current atmosphere. Safe to call outside a provider (marketing
 * previews, isolated component tests) — it then resolves from the device clock.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context) return context;
  return {
    ...FALLBACK_CONTEXT,
    theme: getTimeTheme(new Date()),
  };
}

/** Hour-only hook for contextual copy that must not re-render on theme change. */
export function useCurrentHour(): number {
  const { currentHour } = useTheme();
  return currentHour;
}

export function useTimeThemePeriod() {
  const { theme } = useTheme();
  return TIME_THEME_PERIODS[theme];
}

export { getTimeThemeForHour };
