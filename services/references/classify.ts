import type { SourceQuality } from '@prisma/client';

import {
  deriveTradition,
  type ReferenceCategory,
} from '@/services/references/categories';
import type { Tradition } from '@prisma/client';

/**
 * Document classification.
 *
 * Two questions are answered here, and they are different:
 *
 *  1. What is this book *usable for*? A Victorian fortune-telling manual is
 *     usable as `fortune_telling`, `dream_interpretation` and
 *     `occult_historical` at once, so a document carries a set of categories.
 *
 *  2. Is it reference material *at all*? Several files in this corpus have
 *     titles that promise reference value but are actually fiction — a drama, a
 *     children's story collection, a book of literary satire. Those are marked
 *     `literary_only` and kept in the library but out of the retrieval index,
 *     because a novel about San Francisco has no business grounding an
 *     interpretation of someone's dream.
 *
 * Everything is decided from the text and the stated metadata. Nothing is
 * inferred from the filename alone, and no metadata is invented.
 */

/** Signal density is measured over a sample; these books reach 1.5 MB. */
const SAMPLE_CHARS = 500_000;

export interface ClassificationEvidence {
  /** Reference/dictionary phrasing per 1000 words. */
  referenceDensity: number;
  /** Narrative phrasing per 1000 words. */
  narrativeDensity: number;
  /** Reported-belief phrasing per 1000 words. */
  folkloreDensity: number;
  /** Share of text inside quotation marks. */
  dialogueRatio: number;
  /** Share of tokens that look like OCR damage. */
  garbledTokenRatio: number;
  wordCount: number;
  topSignals: string[];
}

export interface ClassificationResult {
  categories: ReferenceCategory[];
  quality: SourceQuality;
  ragEnabled: boolean;
  excludedReason: string | null;
  tradition: Tradition;
  description: string;
  evidence: ClassificationEvidence;
}

interface CategorySignal {
  category: ReferenceCategory;
  /** Decisive when present in the title. */
  title: RegExp;
  /** Dots on the board when present in the body. */
  body: RegExp;
  /** Minimum body density (per 1000 words) to qualify without a title match. */
  minDensity: number;
}

/**
 * The signal table. Patterns are deliberately phrase-level rather than single
 * words: "money" appears in every book ever written, "to dream of money" does
 * not.
 */
const SIGNALS: CategorySignal[] = [
  {
    category: 'dream_interpretation',
    title: /dream|traum|dröm|oneirocrit/i,
    body: /\b(?:to dream of|dreaming of|if you dream|in a dream|dreams? (?:of|about) [a-z]+ (?:means|signifies|denotes|foretells|portends|indicates)|dream ?book|interpretation of dreams|dream dictionary|traumdeutung|traumbuch|träumt|geträumt|drömbok|drömtydning|drömmar|drömde)\b/gi,
    minDensity: 0.8,
  },
  {
    category: 'dreams_psychology',
    title: /psychoanalys|psycholog|unbewusst|traumdeutung|delusion and dream/i,
    body: /\b(?:unconscious|psychoanalys|repression|wish[- ]fulfil|latent content|manifest content|dream[- ]work|censor|libido|neurosis|dreamer'?s psyche|unbewusste|verdrängung|traumarbeit|omedvetna|förträngning)\b/gi,
    minDensity: 1.2,
  },
  {
    category: 'fortune_telling',
    title: /fortune|fortunes|wahrsag|spådom/i,
    body: /\b(?:fortune[- ]?tell|tell(?:ing)? fortunes|your fortune|fortunes? (?:will|may|are)|foretell|soothsay|diviner|wahrsag|spådom|spåkona)\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'clairvoyance',
    title: /clairvoyan/i,
    body: /\b(?:clairvoyan|second sight|seeing at a distance|inner sight)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'precognition',
    title: /precognition|premonition/i,
    body: /\b(?:premonition|precognition|foreknowledge|presentiment|foreboding of what)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'telepathy',
    title: /telepath|thought[- ]transference/i,
    body: /\b(?:telepath|thought[- ]transference|mind[- ]reading|mental suggestion)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'psychometry',
    title: /psychometry/i,
    body: /\b(?:psychometr|reading objects by touch)\b/gi,
    minDensity: 0.3,
  },
  {
    category: 'divination',
    title: /divination|augur|sortilege/i,
    body: /\b(?:divination|divining|augur|sortilege|oracle|soothsaying|divinatory)\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'astrology',
    title: /astrolog|zodiac|horoscope|planets/i,
    body: /\b(?:astrolog|zodiac|horoscope|nativity|planetary|sign of the zodiac|ascendant|birth ?chart)\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'numerology',
    title: /numerolog|number/i,
    body: /\b(?:numerolog|number of your name|birth number|occult (?:meaning|value) of numbers|planet(?:ary)? number)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'tarot',
    title: /tarot/i,
    body: /\b(?:tarot|major arcana|minor arcana|the hanged man|wheel of fortune card)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'cartomancy',
    title: /cartomancy|card[s]? (?:of|reading)/i,
    body: /\b(?:cartomancy|playing cards|deck of cards|card reading|ace of (?:spades|hearts|clubs|diamonds)|king of (?:spades|hearts|clubs|diamonds))\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'palmistry',
    title: /palmistr|palm|hand/i,
    body: /\b(?:palmistr|line of (?:life|head|heart)|the mount of|lines? (?:in|of) the (?:hand|palm)|chiromanc)\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'omens',
    title: /omen|augur|sign/i,
    body: /\b(?:omen|augur|portent|ill luck|good luck to (?:see|meet)|it is unlucky|sign of (?:death|rain|good|evil))\b/gi,
    minDensity: 0.5,
  },
  {
    category: 'signs_synchronicity',
    title: /synchroni|sign/i,
    body: /\b(?:synchroni|meaningful coincidence|recurring sign|a sign that|repeating (?:number|sign|dream))\b/gi,
    minDensity: 0.3,
  },
  {
    category: 'scrying',
    title: /scry|crystal/i,
    body: /\b(?:scrying|crystal ?gaz|looking ?glass|magic mirror|divining rod|water ?gaz)\b/gi,
    minDensity: 0.3,
  },
  {
    category: 'spiritualism',
    title: /spiritualis|seance|séance/i,
    body: /\b(?:spiritualis|séance|seance|mediumship|spirit (?:communication|manifestation|circle)|planchette|ouija)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'psychical_research',
    title: /psychical|parapsycholog/i,
    body: /\b(?:psychical research|society for psychical|parapsycholog|extra[- ]sensory|psychic phenomenon)\b/gi,
    minDensity: 0.4,
  },
  {
    category: 'folklore',
    title: /folk|legend|twilight|fairy|sage/i,
    body: /\b(?:folk[- ]?lore|fairy|fairies|peasant|legend|superstition|old people say|the country people|tradition among|volksglaube|sagen|sägen|folktro|sägner)\b/gi,
    minDensity: 0.8,
  },
  {
    category: 'mythology',
    title: /myth|legend|classic|celtic/i,
    body: /\b(?:myth|mytholog|gods? and goddess|olympus|norse|celtic|heroic age|legend of)\b/gi,
    minDensity: 0.8,
  },
  {
    category: 'symbolism',
    title: /symbol/i,
    body: /\b(?:symbol(?:is|iz| of)|emblem|stands for|is emblematic|signifies the)\b/gi,
    minDensity: 0.8,
  },
  {
    category: 'psychology',
    title: /psycholog|psychoanalys|mind|seele/i,
    body: /\b(?:psycholog|psychoanalys|mental life|the mind|neurosis|hysteria|subconscious|consciousness|psychologie|seele|psyche|psykolog|själ)\b/gi,
    minDensity: 1.2,
  },
  {
    category: 'occult_historical',
    title: /occult|magic|witch|esoteric/i,
    body: /\b(?:occult|magic|witch|sorcer|talisman|amulet|esoteric|hermetic|alchemy|grimoire|spell)\b/gi,
    minDensity: 1.0,
  },
];

/** Categories that mark a book as a practical manual for the occult arts. */
const OCCULT_PRACTICE_CATEGORIES: ReferenceCategory[] = [
  'fortune_telling',
  'divination',
  'tarot',
  'cartomancy',
  'palmistry',
  'astrology',
  'numerology',
  'omens',
  'scrying',
  'spiritualism',
];

const NARRATIVE_SIGNAL =
  /\b(?:said|cried|replied|exclaimed|whispered|answered|murmured|shouted|laughed|continued)\b/gi;

/**
 * Reported-belief markers. A book that keeps saying "the country people say" is
 * collecting folklore, not telling a story — which is the difference between
 * Yeats' *Celtic Twilight* and a children's story anthology.
 */
const FOLKLORE_MARKERS =
  /\b(?:the (?:country )?people (?:say|said|believe)|old people say|it is (?:said|believed) (?:that|among)|fairy|fairies|folk[- ]?lore|superstition|legend has it|tradition among|peasant(?:s|ry)?)\b/gi;

const GARBLED_TOKEN = /\b(?:[a-z]{0,2}[bcdfghjklmnpqrstvwxz]{4,}[a-z]{0,2}|[a-z]*([a-z])\1\1[a-z]*)\b/gi;

/** Quotation marks, straight and curly, for dialogue measurement. */
const QUOTED = /"[^"]{2,4000}"|“[^”]{2,4000}”/g;

function sampleOf(text: string): string {
  if (text.length <= SAMPLE_CHARS) return text;
  const third = Math.floor(SAMPLE_CHARS / 3);
  const middle = Math.floor(text.length / 2);
  return `${text.slice(0, third)}${text.slice(middle, middle + third)}${text.slice(-third)}`;
}

function countMatches(text: string, pattern: RegExp): number {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    count += 1;
    // A dense book can match tens of thousands of times; density plateaus.
    if (count > 4000) break;
    if (match.index === re.lastIndex) re.lastIndex += 1;
  }
  return count;
}

/**
 * Publication year, only when the book states one.
 *
 * Gutenberg release dates are recent digitisation dates and must never be used
 * as the publication year, so those are excluded explicitly.
 */
export function extractPublicationYear(text: string, releaseYear: number | null): number | null {
  const sample = `${text.slice(0, 60_000)}\n${text.slice(-20_000)}`;
  const pattern =
    /\b(?:copyright(?:ed)?|first (?:published|printed|issued)|published|printed (?:for|by))\b[^.\n]{0,60}?\b(1[5-9]\d{2}|20[0-2]\d)\b/gi;

  const candidates: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(sample)) !== null) {
    const year = Number(match[1]);
    if (releaseYear !== null && year === releaseYear) continue;
    candidates.push(year);
  }

  if (candidates.length === 0) return null;
  // The earliest stated year is the original publication in a reprint.
  return Math.min(...candidates);
}

export interface ClassifyInput {
  title: string;
  body: string;
  releaseYear: number | null;
  /**
   * Whether the structure pass found a dictionary. Structural evidence beats
   * prose statistics: a book laid out as ten thousand short entries is a
   * reference work no matter how much narration the entries contain.
   */
  dictionaryLike?: boolean;
}

export function classifyDocument(input: ClassifyInput): ClassificationResult {
  const sample = sampleOf(input.body);
  const words = sample.match(/[\p{L}\p{N}']+/gu) ?? [];
  const wordCount = Math.max(1, words.length);
  const per1000 = (count: number): number => (count / wordCount) * 1000;

  // Deliberately phrase-level and domain-specific. Generic connectors such as
  // "means", "indicates" and "according to" appear in every novel ever written,
  // and counting them made fiction look like reference material.
  const referenceCount = countMatches(
    sample,
    /\b(?:signifies|denotes|foretells|portends|betokens|to dream of|if you dream|in a dream|is a sign|augur(?:y|ies)|omen|divination|interpretation of dreams|symbol of|symbolis(?:es|ed)|symboliz(?:es|ed)|dream ?book|traumdeutung|bedeutet|bedeuten|vorbedeutung|drömtydning|drömbok|betyder|betyda|förebud)\b/gi,
  );
  const narrativeCount = countMatches(sample, NARRATIVE_SIGNAL);
  const folkloreCount = countMatches(sample, FOLKLORE_MARKERS);

  const quotedChars = (sample.match(QUOTED) ?? []).reduce((sum, value) => sum + value.length, 0);
  const dialogueRatio = quotedChars / Math.max(1, sample.length);

  const garbled = countMatches(sample, GARBLED_TOKEN);
  const garbledTokenRatio = garbled / wordCount;

  const referenceDensity = per1000(referenceCount);
  const narrativeDensity = per1000(narrativeCount);
  const folkloreDensity = per1000(folkloreCount);

  const scored: Array<{ category: ReferenceCategory; score: number; title: boolean }> = [];
  for (const signal of SIGNALS) {
    const titleHit = signal.title.test(input.title);
    const density = per1000(countMatches(sample, signal.body));
    const qualifies = density >= signal.minDensity;
    if (!titleHit && !qualifies) continue;
    scored.push({
      category: signal.category,
      // A title match is strong evidence; body density breaks ties.
      score: (titleHit ? 6 : 0) + Math.min(6, density * 1.5),
      title: titleHit,
    });
  }

  scored.sort((a, b) => b.score - a.score);

  const categories: ReferenceCategory[] = scored.slice(0, 4).map((entry) => entry.category);

  // --- Is this reference material at all? --------------------------------
  const dictionaryLike = input.dictionaryLike ?? false;
  const looksLikeDrama = /\b(?:DRAMATIS PERSONAE|ACT [IVX]+\.|SCENE [IVX]+\.)\b/.test(
    input.body.slice(0, 40_000),
  );
  const fictionTitle =
    /(?:\ba (?:novel|drama|romance)\b|\bstories\b|\btales\b|\bpoems\b|\bplays?\b|\banthology\b)/i.test(
      input.title,
    );

  /*
   * Fiction is only declared on positive evidence, never merely because
   * reference phrasing is thin.
   *
   * The thresholds are calibrated against the measured corpus, and the gap is
   * wide: the three genuinely fictional files sit at a reference density of
   * 0.02–0.05, while the weakest real reference work sits at 0.43. The gate is
   * therefore placed in the middle of that gap, which leaves a lot of room
   * before a legitimate book is misread as fiction.
   *
   * `looksLikeDrama` is exempt from the density test because stage directions
   * are decisive on their own.
   */
  const strongReference = dictionaryLike || referenceDensity >= 0.2;
  const readsAsNarrative = dialogueRatio > 0.05 && narrativeDensity > 0.8;
  // A book that keeps reporting what "the country people say" is collecting
  // folklore rather than telling a story. This is what separates Yeats' Celtic
  // Twilight from a children's story anthology, which look alike otherwise.
  const collectsFolklore = folkloreDensity >= 0.5;

  const isFiction =
    looksLikeDrama ||
    (!strongReference && !collectsFolklore && (fictionTitle || readsAsNarrative));

  const evidence: ClassificationEvidence = {
    referenceDensity: Math.round(referenceDensity * 100) / 100,
    narrativeDensity: Math.round(narrativeDensity * 100) / 100,
    folkloreDensity: Math.round(folkloreDensity * 100) / 100,
    dialogueRatio: Math.round(dialogueRatio * 1000) / 1000,
    garbledTokenRatio: Math.round(garbledTokenRatio * 10_000) / 10_000,
    wordCount,
    topSignals: scored.slice(0, 5).map((entry) => `${entry.category}(${entry.score.toFixed(1)})`),
  };

  let finalCategories = categories;
  let excludedReason: string | null = null;

  if (isFiction) {
    finalCategories = ['literary_only'];
    excludedReason = looksLikeDrama
      ? 'Drama — a script rather than reference material'
      : 'Narrative fiction or literary prose with no reference value';
  }

  // Historical manuals of the occult arts. Built through a Set because a book
  // can already have scored `occult_historical` on its own.
  if (
    !finalCategories.includes('literary_only') &&
    finalCategories.some((category) => OCCULT_PRACTICE_CATEGORIES.includes(category))
  ) {
    finalCategories = [...new Set<ReferenceCategory>([...finalCategories, 'occult_historical'])];
  }

  if (finalCategories.length === 0) {
    finalCategories = ['literary_only'];
    excludedReason ??= 'No reference category could be established from the text';
  }

  // --- Quality ------------------------------------------------------------
  const hasReferenceCategory = finalCategories.some(
    (category) => category === 'dream_interpretation' || category === 'fortune_telling',
  );
  const hasDiscussionCategory = finalCategories.some((category) =>
    (
      [
        'dreams_psychology',
        'psychology',
        'folklore',
        'mythology',
        'psychical_research',
        'occult_historical',
        'symbolism',
      ] as ReferenceCategory[]
    ).includes(category),
  );

  let quality: SourceQuality;
  if (finalCategories.includes('literary_only')) {
    quality = 'LOW';
  } else if (garbledTokenRatio > 0.02) {
    // Heavy OCR damage makes passages unreliable even when the topic is right.
    quality = 'LOW';
  } else if (hasReferenceCategory && referenceDensity >= 1.5) {
    quality = 'HIGH';
  } else if (hasReferenceCategory || hasDiscussionCategory) {
    quality = 'MEDIUM';
  } else {
    quality = 'LOW';
  }

  const ragEnabled = !finalCategories.includes('literary_only');

  const description = buildDescription({
    title: input.title,
    categories: finalCategories,
    quality,
    referenceDensity,
  });

  return {
    categories: finalCategories,
    quality,
    ragEnabled,
    excludedReason,
    tradition: deriveTradition(finalCategories),
    description,
    evidence,
  };
}

/**
 * A factual, generated description. It states only what was measured, so it can
 * never contradict the document it describes.
 */
function buildDescription(input: {
  title: string;
  categories: ReferenceCategory[];
  quality: SourceQuality;
  referenceDensity: number;
}): string {
  const listed = input.categories.filter((category) => category !== 'literary_only');
  const subject = listed.length > 0 ? listed.join(', ') : 'no reference category';
  const density = input.referenceDensity.toFixed(1);

  if (input.categories.includes('literary_only')) {
    return `Held for completeness but excluded from retrieval: ${subject}. Assessed reference value is low.`;
  }

  return `Reference source classified as ${subject}. Assessed ${input.quality.toLowerCase()} quality, with roughly ${density} reference or interpretive statements per 1,000 words.`;
}
