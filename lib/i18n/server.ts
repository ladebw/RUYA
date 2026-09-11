import { cookies } from 'next/headers';

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  getDirection,
  normalizeLocale,
  type Direction,
  type Locale,
} from './config';
import { createTranslator, type Translator } from './translate';

/** Resolve the active locale from the cookie set by the language switcher. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

export interface LocaleContext {
  locale: Locale;
  dir: Direction;
  t: Translator;
}

export async function getLocaleContext(): Promise<LocaleContext> {
  const locale = await getLocale();
  return {
    locale,
    dir: getDirection(locale),
    t: createTranslator(locale),
  };
}

export { DEFAULT_LOCALE };
