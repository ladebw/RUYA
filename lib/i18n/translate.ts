import { getDirection, type Locale } from './config';

import en from '@/content/locales/en.json';
import fr from '@/content/locales/fr.json';
import ar from '@/content/locales/ar.json';

/**
 * RUYA dictionaries.
 *
 * `en` is the source of truth. A unit test asserts that every locale exposes
 * exactly the same key set, so a missing translation fails CI rather than
 * silently falling back in production.
 */
export type Dictionary = typeof en;

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  fr: fr as Dictionary,
  ar: ar as Dictionary,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}

type Primitive = string | number;

/**
 * Resolve a dotted key path (`nav.home`) against a dictionary.
 * Returns `null` when absent so callers can fall back deliberately.
 */
export function lookup(dictionary: Dictionary, key: string): string | null {
  const segments = key.split('.');
  let current: unknown = dictionary;

  for (const segment of segments) {
    if (typeof current !== 'object' || current === null) return null;
    current = (current as Record<string, unknown>)[segment];
  }

  return typeof current === 'string' ? current : null;
}

export type TranslateValues = Record<string, Primitive>;

/**
 * Interpolate `{placeholders}`. Unknown placeholders are left visible so
 * mistakes are obvious during development instead of rendering emptiness.
 */
export function interpolate(template: string, values?: TranslateValues): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}

export interface Translator {
  (key: string, values?: TranslateValues): string;
  locale: Locale;
  dir: 'ltr' | 'rtl';
}

export function createTranslator(locale: Locale): Translator {
  const dictionary = getDictionary(locale);

  const translate = ((key: string, values?: TranslateValues) => {
    const template = lookup(dictionary, key) ?? lookup(DICTIONARIES.en, key) ?? key;
    return interpolate(template, values);
  }) as Translator;

  translate.locale = locale;
  translate.dir = getDirection(locale);

  return translate;
}
