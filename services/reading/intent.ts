import type { InterpretationStyle, Tradition } from '@prisma/client';

/**
 * Intent detection.
 *
 * RUYA has no modes. The reader writes whatever they want and this module works
 * out what kind of reading is being asked for, so the pipeline can pick the
 * right references. It is deterministic and multilingual — no model call, so it
 * also runs in the browser to drive the reading ceremony before the server
 * responds.
 *
 * It is deliberately a *lexical* classifier: honest about what it is, cheap,
 * testable, and easy to extend with more signals later.
 */

export const READING_TOPICS = [
  'dream',
  'symbolism',
  'astrology',
  'numerology',
  'tarot',
  'omens',
  'synchronicity',
  'intuition',
  'fortune',
  'spiritual',
  'general',
] as const;

export type ReadingTopic = (typeof READING_TOPICS)[number];

export interface ReadingIntent {
  topic: ReadingTopic;
  /** Other topics that also fired, strongest first. */
  secondary: ReadingTopic[];
  /** 0..1 — how clearly the words pointed at one topic. */
  confidence: number;
  /** Human-readable topic name, for internal labelling only. */
  label: string;
  /** Traditions the retrieval step should favour. */
  traditions: Tradition[];
  /** Interpretation perspective to generate. Never shown as a choice. */
  style: InterpretationStyle;
}

export interface TopicDefinition {
  topic: ReadingTopic;
  label: string;
  traditions: Tradition[];
  style: InterpretationStyle;
  /** Weighted phrases. Longer phrases are matched too, so order is irrelevant. */
  signals: Array<{ term: string; weight: number }>;
  /**
   * Some topics only count when the text looks like a *question about* the
   * topic rather than an incidental mention.
   */
  requireInterrogative?: boolean;
}

function s(weight: number, ...terms: string[]): Array<{ term: string; weight: number }> {
  return terms.map((term) => ({ term, weight }));
}

const TOPICS: TopicDefinition[] = [  {
    topic: 'astrology',
    label: 'Astrology',
    traditions: ['CULTURAL', 'MYTHOLOGY', 'RELIGIOUS'],
    style: 'SYMBOLIC',
    signals: [
      ...s(3, 'astrology', 'astrological', 'astrologie', 'birth chart', 'natal chart', 'thème astral', 'الأبراج', 'علم الفلك', 'طالعي'),
      ...s(3, 'horoscope', 'horoscopes', 'zodiac', 'zodiac sign', 'sun sign', 'moon sign', 'rising sign', 'ascendant', 'zodiaque', 'برج', 'البرج'),
      // Arabic attaches possessives directly: "my sign" is `برجي`, so the
      // suffixed forms have to be listed rather than relying on a boundary.
      ...s(3, 'برجي', 'برجك', 'برجه', 'برجها', 'طالع', 'الطالع'),
      ...s(2, 'mercury retrograde', 'venus', 'mars', 'jupiter', 'saturn', 'pluto', 'neptune', 'solar return', 'houses', 'planets', 'الكواكب', 'زحل', 'المشتري'),
    ],
  },
  {
    topic: 'numerology',
    label: 'Numerology',
    traditions: ['CULTURAL', 'FOLKLORE', 'MYTHOLOGY'],
    style: 'SYMBOLIC',
    signals: [
      ...s(3, 'numerology', 'numerological', 'numérologie', 'علم الأعداد', 'العددي'),
      ...s(2, 'life path', 'angel number', 'angel numbers', 'birth number', 'chemin de vie', 'nombre angélique', 'رقم الملاك'),
      ...s(1, 'numbers', 'number', 'nombres', 'nombre', 'أرقام', 'رقم'),
    ],
  },
  {
    topic: 'tarot',
    label: 'Tarot',
    traditions: ['CULTURAL', 'MYTHOLOGY', 'FOLKLORE'],
    style: 'SYMBOLIC',
    signals: [
      ...s(3, 'tarot', 'tirage', 'التاروت', 'بطاقات التاروت'),
      ...s(2, 'major arcana', 'minor arcana', 'arcana', 'the fool', 'the tower', 'the hanged man', 'the moon card', 'the sun card', 'spread', 'tarot card', 'carte de tarot'),
    ],
  },
  {
    topic: 'omens',
    label: 'Omens and signs',
    traditions: ['FOLKLORE', 'CLASSICAL_ARABIC', 'RELIGIOUS', 'CULTURAL'],
    style: 'TRADITIONAL',
    signals: [
      ...s(3, 'omen', 'omens', 'augury', 'portent', 'présage', 'فأل', 'فأل سيء'),
      ...s(2, 'is this a sign', 'a sign from', 'bad sign', 'good sign', 'meaning of this sign', "un signe", 'هل هذه علامة', 'علامة'),
      ...s(1, 'sign', 'signs', 'signe', 'signes', 'إشارة', 'علامة'),
    ],
  },
  {
    topic: 'synchronicity',
    label: 'Synchronicity',
    traditions: ['JUNGIAN', 'MODERN_PSYCHOLOGY', 'CULTURAL'],
    style: 'PSYCHOLOGICAL',
    signals: [
      ...s(3, 'synchronicity', 'synchronicities', 'synchronicité', 'تزامن', 'التزامن'),
      ...s(2, 'coincidence', 'coincidences', 'coïncidence', 'مصادفة', 'مصادفات'),
      ...s(2, 'keeps happening', 'keep seeing', 'repeating number', 'same number', 'over and over', 'revoir sans cesse', 'يتكرر'),
    ],
  },
  {
    topic: 'intuition',
    label: 'Intuition',
    traditions: ['JUNGIAN', 'MODERN_PSYCHOLOGY'],
    style: 'PSYCHOLOGICAL',
    signals: [
      ...s(3, 'clairvoyance', 'clairvoyant', 'premonition', 'precognition', 'استبصار', 'بصيرة'),
      ...s(2, 'psychic', 'sixth sense', 'gut feeling', 'intuition', 'hunch', 'intuition forte', 'حدس', 'حدسي'),
    ],
  },
  {
    topic: 'fortune',
    label: 'Fortune',
    traditions: ['FOLKLORE', 'CLASSICAL_ARABIC', 'CULTURAL'],
    style: 'TRADITIONAL',
    signals: [
      ...s(3, 'fortune telling', 'fortune-telling', 'fortune teller', 'divination', 'cartomancy', 'chiromancy', 'voyance', 'divination', 'fortune', 'العرافة', 'قراءة الطالع'),
      ...s(2, 'my future', 'will i', 'am i going to', 'what will happen', 'fate', 'destiny', 'luck', 'destin', 'avenir', 'مستقبلي', 'حظي', 'قدري'),
    ],
  },
  {
    topic: 'spiritual',
    label: 'Spiritual question',
    traditions: ['RELIGIOUS', 'ISLAMIC', 'CLASSICAL_ARABIC', 'MYTHOLOGY'],
    style: 'TRADITIONAL',
    signals: [
      ...s(3, 'spiritual', 'spirituality', 'spirituel', 'spiritualité', 'روحاني', 'روحانية'),
      ...s(2, 'my soul', 'prayer', 'praying', 'divine', 'sacred', 'god', 'angels', 'mon âme', 'prière', 'dieu', 'روحي', 'صلاة', 'الله', 'الملائكة'),
    ],
  },
  {
    topic: 'symbolism',
    label: 'Symbolism',
    traditions: ['CULTURAL', 'MYTHOLOGY', 'JUNGIAN', 'FOLKLORE'],
    style: 'SYMBOLIC',
    signals: [
      ...s(3, 'symbolism', 'symbolic', 'symbolise', 'symbolize', 'symbole', 'symbolique', 'رمزية', 'رمزي'),
      ...s(2, 'what does it mean', 'meaning of', 'what does the', 'represent', 'signification', 'que signifie', 'ماذا يعني', 'معنى'),
      ...s(1, 'symbol', 'symbols', 'symbole', 'symboles', 'رمز', 'رموز'),
    ],
  },
  {
    topic: 'dream',
    label: 'Dream',
    traditions: ['JUNGIAN', 'CLASSICAL_ARABIC', 'MODERN_PSYCHOLOGY', 'FREUDIAN', 'ISLAMIC'],
    style: 'BALANCED',
    signals: [
      ...s(3, 'dream', 'dreams', 'dreamt', 'dreamed', 'nightmare', 'nightmares', 'rêve', 'rêves', 'cauchemar', 'حلم', 'أحلام', 'كابوس', 'رؤيا'),
      ...s(2, 'i saw in my sleep', 'while sleeping', 'woke up', 'last night i', 'in my sleep', "j'ai rêvé", 'en dormant', 'رأيت في المنام', 'استيقظت'),
      ...s(1, 'slept', 'sleeping', 'asleep', 'dormi', 'نمت', 'المنام'),
    ],
  },
];

/** Topic definitions, exposed so callers can reuse the routing tables. */
export { TOPICS as TOPIC_DEFINITIONS };

/** Narrative past-tense markers: strong evidence this is a dream report. */
const NARRATIVE_MARKERS = [
  'i was', 'i saw', 'i went', 'i felt', 'there was', 'there were', 'i found',
  "j'étais", "j'ai vu", "j'ai rêvé", "il y avait",
  'كنت', 'رأيت', 'شعرت', 'كان هناك', 'وجدت',
];

/** Question markers: shifts weight toward "asking about" a topic. */
const QUESTION_MARKERS = [
  'what', 'why', 'how', 'does', 'is it', 'could', 'should', 'can you', 'meaning',
  'quoi', 'pourquoi', 'comment', 'est-ce', 'signifie', 'peux-tu',
  'ماذا', 'لماذا', 'كيف', 'هل', 'معنى',
];

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2019\u2018]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Counts whole-word-ish occurrences with an Arabic-aware boundary. */
function countTerm(haystack: string, term: string): number {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isArabic = /[\u0600-\u06ff]/u.test(term);

  const pattern = isArabic
    ? new RegExp(`(?:^|[^\\p{L}\\p{N}]|[وفبكل])(${escaped})(?=$|[^\\p{L}\\p{N}])`, 'giu')
    : new RegExp(`(^|[^\\p{L}\\p{N}])(${escaped})(?=$|[^\\p{L}\\p{N}])`, 'giu');

  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(haystack)) !== null) {
    count += 1;
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return count;
}

/**
 * Classify a piece of writing.
 *
 * Ties are broken by the order in `TOPICS`, which puts narrative dream content
 * ahead of abstract questions when a text genuinely straddles both.
 */
export function detectIntent(text: string): ReadingIntent {
  const haystack = normalise(text);
  const scores = new Map<ReadingTopic, number>();

  if (haystack.length === 0) return fallbackIntent();

  for (const definition of TOPICS) {
    let score = 0;
    for (const { term, weight } of definition.signals) {
      const hits = countTerm(haystack, term);
      if (hits > 0) score += weight * (1 + Math.min(hits - 1, 2) * 0.25);
    }
    if (score > 0) scores.set(definition.topic, score);
  }

  // A past-tense narrative is a dream report even without the word "dream".
  const narrativeHits = NARRATIVE_MARKERS.reduce(
    (sum, marker) => sum + (haystack.includes(marker) ? 1 : 0),
    0,
  );
  if (narrativeHits > 0) {
    scores.set('dream', (scores.get('dream') ?? 0) + narrativeHits * 1.5);
  }

  // An explicit number is the clearest signal that this is a numerology
  // question — "I keep seeing the number 7" is about the number, not about the
  // repetition, so numerology has to outrank synchronicity here.
  if (/\d/u.test(haystack)) {
    scores.set('numerology', (scores.get('numerology') ?? 0) + 2);
  }

  // If the text is a question about a topic, that topic is what is being asked.
  const asks = QUESTION_MARKERS.some((marker) => haystack.includes(marker));
  if (asks) {
    for (const topic of ['symbolism', 'omens', 'synchronicity', 'astrology', 'numerology', 'tarot'] as const) {
      if (scores.has(topic)) scores.set(topic, (scores.get(topic) ?? 0) + 0.75);
    }
  }

  if (scores.size === 0) return fallbackIntent();

  const ranked = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
  const best = ranked[0];
  if (!best) return fallbackIntent();

  const [topic, topScore] = best;
  const runnerUp = ranked[1]?.[1] ?? 0;
  const definition = TOPICS.find((entry) => entry.topic === topic) ?? TOPICS[TOPICS.length - 1]!;

  // Confidence reflects how decisively the top topic beat the runner-up.
  const confidence =
    ranked.length === 1
      ? Math.min(0.95, 0.5 + topScore / 12)
      : Math.max(0.3, Math.min(0.9, 0.55 + (topScore - runnerUp) / (topScore + runnerUp) * 0.4));

  return {
    topic,
    secondary: ranked.slice(1, 4).map(([name]) => name),
    confidence: Math.round(confidence * 100) / 100,
    label: definition.label,
    traditions: definition.traditions,
    style: definition.style,
  };
}

function fallbackIntent(): ReadingIntent {
  return {
    // With nothing to go on, a reading is a reading: treat it as a narrative.
    topic: 'dream',
    secondary: [],
    confidence: 0.3,
    label: 'Dream',
    traditions: ['JUNGIAN', 'CLASSICAL_ARABIC', 'MODERN_PSYCHOLOGY'],
    style: 'BALANCED',
  };
}

/** Topic definition lookup for UI copy that varies by intent. */
export function describeTopic(topic: ReadingTopic): string {
  return TOPICS.find((entry) => entry.topic === topic)?.label ?? 'Reading';
}

/** True when the topic is one where certainty must be especially guarded. */
export function isSpeculativeTopic(topic: ReadingTopic): boolean {
  return topic === 'fortune' || topic === 'intuition' || topic === 'omens' || topic === 'astrology';
}

export const TOPIC_LABELS: Record<ReadingTopic, string> = {
  dream: 'Dream',
  symbolism: 'Symbolism',
  astrology: 'Astrology',
  numerology: 'Numerology',
  tarot: 'Tarot',
  omens: 'Omens and signs',
  synchronicity: 'Synchronicity',
  intuition: 'Intuition',
  fortune: 'Fortune',
  spiritual: 'Spiritual question',
  general: 'Reading',
};
