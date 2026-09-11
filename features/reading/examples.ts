import type { ReadingTopic } from '@/services/reading/intent';

/**
 * Discovery examples on Home.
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
}

export const READING_EXAMPLES: readonly ReadingExample[] = [
  {
    topic: 'dream',
    titleKey: 'examples.dreamTitle',
    bodyKey: 'examples.dreamBody',
    placeholderKey: 'examples.dreamPlaceholder',
  },
  {
    topic: 'intuition',
    titleKey: 'examples.clairvoyanceTitle',
    bodyKey: 'examples.clairvoyanceBody',
    placeholderKey: 'examples.clairvoyancePlaceholder',
  },
  {
    topic: 'fortune',
    titleKey: 'examples.fortuneTitle',
    bodyKey: 'examples.fortuneBody',
    placeholderKey: 'examples.fortunePlaceholder',
  },
  {
    topic: 'astrology',
    titleKey: 'examples.astrologyTitle',
    bodyKey: 'examples.astrologyBody',
    placeholderKey: 'examples.astrologyPlaceholder',
  },
  {
    topic: 'numerology',
    titleKey: 'examples.numerologyTitle',
    bodyKey: 'examples.numerologyBody',
    placeholderKey: 'examples.numerologyPlaceholder',
  },
  {
    topic: 'synchronicity',
    titleKey: 'examples.signsTitle',
    bodyKey: 'examples.signsBody',
    placeholderKey: 'examples.signsPlaceholder',
  },
  {
    topic: 'omens',
    titleKey: 'examples.symbolsTitle',
    bodyKey: 'examples.symbolsBody',
    placeholderKey: 'examples.symbolsPlaceholder',
  },
  {
    topic: 'tarot',
    titleKey: 'examples.tarotTitle',
    bodyKey: 'examples.tarotBody',
    placeholderKey: 'examples.tarotPlaceholder',
  },
];

/** Look up one example by its topic. Used by `/interpret?topic=…`. */
export function findExample(topic: string | undefined): ReadingExample | null {
  if (!topic) return null;
  return READING_EXAMPLES.find((example) => example.topic === topic) ?? null;
}
