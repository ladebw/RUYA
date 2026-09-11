import { getDictionary, createTranslator, type Translator } from './translate';
import { getLocale } from './server';

/**
 * Server-side translator for components that are not themselves pages.
 * Requests within a single render are de-duplicated by Next's `cookies()` cache.
 */
export async function getTranslator(): Promise<Translator> {
  return createTranslator(await getLocale());
}

export { getDictionary };
