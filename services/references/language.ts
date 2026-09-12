/**
 * Language identification.
 *
 * Every source is kept in its original language — nothing is translated during
 * ingestion. This module only records *which* language a book is in, so the
 * corpus can be filtered and so the runtime knows the source text is not in the
 * reader's language.
 *
 * The stated `Language:` field of a Gutenberg file is authoritative when
 * present. The heuristic is only a fallback for files that do not declare one,
 * and it reports its own confidence so a weak guess is visible rather than
 * silently trusted.
 */

/** Gutenberg writes language names out in full. */
const LANGUAGE_NAMES: Record<string, string> = {
  english: 'en',
  german: 'de',
  deutsch: 'de',
  swedish: 'sv',
  svenska: 'sv',
  french: 'fr',
  francais: 'fr',
  français: 'fr',
  spanish: 'es',
  español: 'es',
  italian: 'it',
  italiano: 'it',
  dutch: 'nl',
  nederlands: 'nl',
  portuguese: 'pt',
  arabic: 'ar',
  latin: 'la',
  danish: 'da',
  norwegian: 'no',
  russian: 'ru',
};

export function normaliseLanguageName(value: string | null): string | null {
  if (!value) return null;
  // "English, German" and "en" both occur; take the first tag.
  const first = value.split(/[,;/]/)[0]?.trim().toLowerCase() ?? '';
  if (!first) return null;
  if (/^[a-z]{2}$/.test(first)) return first;
  return LANGUAGE_NAMES[first] ?? null;
}

/**
 * Function words and orthographic markers per language.
 *
 * Chosen to be discriminative rather than exhaustive: Swedish `och`/`att` and
 * German `und`/`der`/`die` separate those two immediately, which matters
 * because both appear in this corpus and share the Latin alphabet.
 */
const SIGNALS: Array<{ code: string; words: string[]; chars?: RegExp }> = [
  { code: 'en', words: ['the', 'and', 'of', 'to', 'that', 'which', 'with', 'shall', 'upon', 'is'] },
  { code: 'de', words: ['der', 'die', 'das', 'und', 'nicht', 'eine', 'ist', 'sich', 'mit', 'auf'], chars: /[äöüß]/ },
  { code: 'sv', words: ['och', 'att', 'det', 'som', 'för', 'med', 'inte', 'jag', 'är', 'till'], chars: /[åäö]/ },
  { code: 'fr', words: ['le', 'la', 'les', 'des', 'est', 'que', 'qui', 'pour', 'dans', 'une'], chars: /[àâçéèêëîïôûùü]/ },
  { code: 'nl', words: ['de', 'het', 'een', 'van', 'niet', 'zijn', 'dat', 'met', 'voor', 'aan'] },
  { code: 'es', words: ['el', 'los', 'las', 'que', 'una', 'para', 'con', 'por', 'como', 'más'], chars: /[ñáéíóúü]/ },
  { code: 'it', words: ['il', 'lo', 'gli', 'che', 'una', 'per', 'con', 'come', 'sono', 'nel'], chars: /[àèéìòù]/ },
  { code: 'da', words: ['og', 'at', 'det', 'som', 'for', 'med', 'ikke', 'jeg', 'er', 'til'] },
  { code: 'no', words: ['og', 'at', 'det', 'som', 'for', 'med', 'ikke', 'jeg', 'er', 'til'] },
  { code: 'pt', words: ['os', 'as', 'que', 'uma', 'para', 'com', 'por', 'como', 'não', 'mais'] },
  { code: 'ar', words: ['في', 'من', 'على', 'أن', 'هذا', 'التي', 'الذي', 'كان', 'مع', 'إلى'], chars: /[\u0600-\u06FF]/ },
  { code: 'la', words: ['et', 'in', 'est', 'non', 'cum', 'qui', 'quae', 'ad', 'sed', 'hoc'] },
];

const WORD_PATTERN = /[\p{L}']+/gu;

export interface LanguageDetection {
  code: string;
  /** 'declared' when Gutenberg stated it, 'heuristic' otherwise. */
  method: 'declared' | 'heuristic' | 'default';
  /** 0–1. Declared languages are reported as 1. */
  confidence: number;
}

/**
 * Detect the language of `text`.
 *
 * `declared` is the value from the file's own metadata and always wins.
 */
export function detectLanguage(text: string, declared: string | null): LanguageDetection {
  const normalised = normaliseLanguageName(declared);
  if (normalised) return { code: normalised, method: 'declared', confidence: 1 };

  // Sample across the book rather than one region; headings alone mislead.
  const sample = text.length > 120_000
    ? `${text.slice(0, 40_000)}\n${text.slice(Math.floor(text.length / 2), Math.floor(text.length / 2) + 40_000)}\n${text.slice(-40_000)}`
    : text;

  const words = sample.toLowerCase().match(WORD_PATTERN) ?? [];
  if (words.length < 40) return { code: 'en', method: 'default', confidence: 0 };

  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);

  const scored = SIGNALS.map((signal) => {
    let score = 0;
    for (const word of signal.words) score += counts.get(word) ?? 0;
    // Orthographic markers are strong evidence, so they count for a lot.
    if (signal.chars) {
      const hits = (sample.match(new RegExp(signal.chars.source, 'g')) ?? []).length;
      score += (hits / Math.max(1, words.length)) * 900;
    }
    return { code: signal.code, score };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0];
  const second = scored[1];
  if (!best || best.score <= 0) return { code: 'en', method: 'default', confidence: 0 };

  const confidence = second && second.score > 0 ? 1 - second.score / best.score : 1;
  return { code: best.code, method: 'heuristic', confidence: Math.max(0, Math.min(1, confidence)) };
}

/** English name for a code, for display and reporting. */
export function languageName(code: string): string {
  const found = Object.entries(LANGUAGE_NAMES).find(([, value]) => value === code);
  if (!found) return code;
  return found[0].charAt(0).toUpperCase() + found[0].slice(1);
}
