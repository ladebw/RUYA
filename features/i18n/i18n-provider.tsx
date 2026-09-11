'use client';

import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

import {
  LOCALE_COOKIE,
  getDirection,
  getIntlTag,
  type Direction,
  type Locale,
} from '@/lib/i18n/config';
import { createTranslator, type TranslateValues, type Translator } from '@/lib/i18n/translate';

export interface I18nContextValue {
  locale: Locale;
  dir: Direction;
  intlTag: string;
  t: Translator;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir: getDirection(locale),
      intlTag: getIntlTag(locale),
      t: createTranslator(locale),
    }),
    [locale],
  );

  /**
   * Keeps the document-level `lang`/`dir` in step with the app locale.
   * `<html>` is rendered statically, so the attribute is corrected here — and
   * earlier still by the inline theme bootstrap, which reads the same cookie.
   */
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute('lang') !== locale) root.setAttribute('lang', locale);
    if (root.getAttribute('dir') !== value.dir) root.setAttribute('dir', value.dir);
  }, [locale, value.dir]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Access the translator. Falls back to an English translator outside a provider. */
export function useT(): Translator {
  const context = useContext(I18nContext);
  if (context) return context.t;
  return createTranslator('en');
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (context) return context;
  return {
    locale: 'en',
    dir: 'ltr',
    intlTag: 'en-US',
    t: createTranslator('en'),
  };
}

/** Persist a locale choice in the cookie so the server renders the right language. */
export function persistLocaleCookie(locale: Locale): void {
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${oneYear}; samesite=lax`;
}

export type { TranslateValues };
