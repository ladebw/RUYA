import type { Tradition } from '@prisma/client';

/**
 * RUYA reference categories.
 *
 * These describe what a source is *usable for*, which is not the same as its
 * subject: a Victorian fortune-telling manual is usable as `fortune_telling`
 * and as `occult_historical` at once. Documents therefore carry a set, not one
 * value, and the admin UI shows all of them.
 *
 * `literary_only` is special — it marks fiction and other material that has no
 * reference value. Such documents are kept in the library (never discarded) but
 * excluded from the retrieval index.
 */
export const REFERENCE_CATEGORIES = [
  'dream_interpretation',
  'dreams_psychology',
  'fortune_telling',
  'clairvoyance',
  'precognition',
  'telepathy',
  'psychometry',
  'divination',
  'astrology',
  'numerology',
  'tarot',
  'cartomancy',
  'palmistry',
  'omens',
  'signs_synchronicity',
  'scrying',
  'spiritualism',
  'psychical_research',
  'occult_historical',
  'folklore',
  'mythology',
  'symbolism',
  'psychology',
  'literary_only',
] as const;

export type ReferenceCategory = (typeof REFERENCE_CATEGORIES)[number];

/** Human-readable labels for the admin UI. */
export const CATEGORY_LABEL: Record<ReferenceCategory, string> = {
  dream_interpretation: 'Dream interpretation',
  dreams_psychology: 'Dreams & psychology',
  fortune_telling: 'Fortune telling',
  clairvoyance: 'Clairvoyance',
  precognition: 'Precognition',
  telepathy: 'Telepathy',
  psychometry: 'Psychometry',
  divination: 'Divination',
  astrology: 'Astrology',
  numerology: 'Numerology',
  tarot: 'Tarot',
  cartomancy: 'Cartomancy',
  palmistry: 'Palmistry',
  omens: 'Omens',
  signs_synchronicity: 'Signs & synchronicities',
  scrying: 'Scrying',
  spiritualism: 'Spiritualism',
  psychical_research: 'Psychical research',
  occult_historical: 'Occult (historical)',
  folklore: 'Folklore',
  mythology: 'Mythology',
  symbolism: 'Symbolism',
  psychology: 'Psychology',
  literary_only: 'Literary only (excluded from RAG)',
};

/**
 * Which categories suit which reading topic.
 *
 * Used only to give a small reranking boost — never to filter. A dream about a
 * number should still be able to surface a folklore passage that happens to
 * discuss it, so this biases rather than restricts.
 */
export const TOPIC_CATEGORY_AFFINITY: Partial<Record<string, ReferenceCategory[]>> = {
  dream: ['dream_interpretation', 'dreams_psychology'],
  symbolism: ['symbolism', 'dream_interpretation'],
  astrology: ['astrology', 'divination'],
  numerology: ['numerology', 'divination'],
  tarot: ['tarot', 'cartomancy', 'divination'],
  omens: ['omens', 'folklore', 'symbolism'],
  synchronicity: ['signs_synchronicity', 'omens', 'folklore'],
  fortune: ['fortune_telling', 'divination', 'cartomancy'],
  intuition: ['clairvoyance', 'precognition', 'psychical_research'],
  spiritual: ['spiritualism', 'psychical_research', 'mythology'],
};

/**
 * Map a category set onto the older single-value `Tradition` enum the retrieval
 * service already ranks on. Derived from the categories rather than stored
 * twice, so the two can never disagree.
 */
export function deriveTradition(categories: readonly ReferenceCategory[]): Tradition {
  const has = (category: ReferenceCategory): boolean => categories.includes(category);

  if (has('dreams_psychology') || has('psychology')) {
    // Freud is the only psychological author in the first batch, and the
    // distinction matters for the style-based tradition bias in retrieval.
    if (has('dream_interpretation')) return 'FREUDIAN';
    return 'MODERN_PSYCHOLOGY';
  }
  if (has('mythology')) return 'MYTHOLOGY';
  if (has('folklore') || has('omens') || has('signs_synchronicity')) return 'FOLKLORE';
  if (
    has('fortune_telling') ||
    has('divination') ||
    has('cartomancy') ||
    has('tarot') ||
    has('numerology') ||
    has('astrology') ||
    has('palmistry') ||
    has('scrying')
  ) {
    return 'FOLKLORE';
  }
  if (has('spiritualism') || has('psychical_research') || has('clairvoyance')) {
    return 'CULTURAL';
  }
  if (has('occult_historical')) return 'CULTURAL';
  if (has('symbolism')) return 'CULTURAL';
  return 'GENERAL';
}

/**
 * Categories that make a document worth retrieving. `literary_only` is absent
 * by construction: a document whose only category is `literary_only` has no
 * reference value.
 */
export const REFERENCE_VALUED_CATEGORIES: readonly ReferenceCategory[] =
  REFERENCE_CATEGORIES.filter((category) => category !== 'literary_only');
