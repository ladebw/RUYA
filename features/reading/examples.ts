import type { ReadingTopic } from '@/services/reading/intent';

/**
 * Discovery cards on Home.
 *
 * These are invitations, not modes. Tapping one opens the same universal input
 * with a topic-appropriate placeholder — RUYA still reads whatever is written
 * and works out the intent itself. Nothing here selects a category.
 */
export interface ReadingExample {
  /** Maps onto the intent detector's topic, so routing stays automatic. */
  topic: ReadingTopic;
  titleKey: string;
  bodyKey: string;
  placeholderKey: string;
  /**
   * Card artwork.
   *
   * The set in `public/images/` is RUYA's own portrait artwork: 1024×1536 PNG
   * masters, served as WebP derivatives produced by
   * `scripts/optimise-home-art.mjs`. The masters are kept beside them and are
   * never served.
   */
  image: {
    src: string;
    /** Localised, descriptive alt text. */
    altKey: string;
    /**
     * `object-position` for the card's portrait viewport.
     *
     * All eight artworks place their subject in the middle band of the frame, so
     * a 4:5 centre crop keeps every principal object whole and none of them set
     * this. It exists so a future image whose subject sits off-centre can be
     * tuned here rather than by compromising the shared card component.
     */
    position?: string;
  };
}

export const READING_EXAMPLES: readonly ReadingExample[] = [
  {
    topic: 'dream',
    titleKey: 'examples.dreamTitle',
    bodyKey: 'examples.dreamBody',
    placeholderKey: 'examples.dreamPlaceholder',
    image: {
      src: '/images/cards/moonlit-crescent-over-a-dreamy-sea.webp',
      altKey: 'examples.dreamAlt',
    },
  },
  {
    topic: 'intuition',
    titleKey: 'examples.clairvoyanceTitle',
    bodyKey: 'examples.clairvoyanceBody',
    placeholderKey: 'examples.clairvoyancePlaceholder',
    image: {
      src: '/images/cards/golden-astral-eye-mandala.webp',
      altKey: 'examples.clairvoyanceAlt',
    },
  },
  {
    topic: 'fortune',
    titleKey: 'examples.fortuneTitle',
    bodyKey: 'examples.fortuneBody',
    placeholderKey: 'examples.fortunePlaceholder',
    image: {
      src: '/images/cards/mystical-golden-crystal-ball-oracle.webp',
      altKey: 'examples.fortuneAlt',
    },
  },
  {
    topic: 'astrology',
    titleKey: 'examples.astrologyTitle',
    bodyKey: 'examples.astrologyBody',
    placeholderKey: 'examples.astrologyPlaceholder',
    image: {
      src: '/images/cards/celestial-golden-zodiac-over-misty-mountains.webp',
      altKey: 'examples.astrologyAlt',
    },
  },
  {
    topic: 'numerology',
    titleKey: 'examples.numerologyTitle',
    bodyKey: 'examples.numerologyBody',
    placeholderKey: 'examples.numerologyPlaceholder',
    image: {
      src: '/images/cards/golden-numerology-portal-in-a-starry-cosmos.webp',
      altKey: 'examples.numerologyAlt',
    },
  },
  {
    topic: 'synchronicity',
    titleKey: 'examples.signsTitle',
    bodyKey: 'examples.signsBody',
    placeholderKey: 'examples.signsPlaceholder',
    image: {
      src: '/images/cards/celestial-golden-portal-at-night.webp',
      altKey: 'examples.signsAlt',
    },
  },
  {
    topic: 'omens',
    titleKey: 'examples.symbolsTitle',
    bodyKey: 'examples.symbolsBody',
    placeholderKey: 'examples.symbolsPlaceholder',
    image: {
      src: '/images/cards/raven-beneath-the-golden-moon-sigil.webp',
      altKey: 'examples.symbolsAlt',
    },
  },
  {
    topic: 'tarot',
    titleKey: 'examples.tarotTitle',
    bodyKey: 'examples.tarotBody',
    placeholderKey: 'examples.tarotPlaceholder',
    image: {
      src: '/images/cards/celestial-tarot-under-the-golden-moon.webp',
      altKey: 'examples.tarotAlt',
    },
  },
];

/** Look up one example by its topic. Used by `/interpret?topic=…`. */
export function findExample(topic: string | undefined): ReadingExample | null {
  if (!topic) return null;
  return READING_EXAMPLES.find((example) => example.topic === topic) ?? null;
}
