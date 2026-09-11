export const LOCALES = ['en', 'fr', 'ar'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_COOKIE = 'ruya.locale';

export type Direction = 'ltr' | 'rtl';

export interface LocaleDescriptor {
  code: Locale;
  /** Endonym — always written in the language itself. */
  label: string;
  englishLabel: string;
  direction: Direction;
  /** BCP-47 tag used for Intl formatting. */
  intlTag: string;
}

export const LOCALE_DESCRIPTORS: Record<Locale, LocaleDescriptor> = {
  en: {
    code: 'en',
    label: 'English',
    englishLabel: 'English',
    direction: 'ltr',
    intlTag: 'en-US',
  },
  fr: {
    code: 'fr',
    label: 'Français',
    englishLabel: 'French',
    direction: 'ltr',
    intlTag: 'fr-FR',
  },
  ar: {
    code: 'ar',
    label: 'العربية',
    englishLabel: 'Arabic',
    direction: 'rtl',
    intlTag: 'ar',
  },
};

export const ORDERED_LOCALES: readonly LocaleDescriptor[] = [
  LOCALE_DESCRIPTORS.en,
  LOCALE_DESCRIPTORS.fr,
  LOCALE_DESCRIPTORS.ar,
];

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function getDirection(locale: Locale): Direction {
  return LOCALE_DESCRIPTORS[locale].direction;
}

export function getIntlTag(locale: Locale): string {
  return LOCALE_DESCRIPTORS[locale].intlTag;
}

/** Fallback chain to the default locale, then the raw key. */
export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  const base = value.split(',')[0]?.trim().split('-')[0]?.toLowerCase();
  return isLocale(base) ? base : DEFAULT_LOCALE;
}
