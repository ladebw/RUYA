import { z } from 'zod';

/**
 * The structured output contract for a reading.
 *
 * The model returns a *reading*: a title, a few human paragraphs, up to three
 * things worth noticing, and one closing reflection. It no longer returns
 * per-tradition sections, because a reading that reads as several schools
 * arguing is exactly what RUYA is not.
 *
 * Reference material still grounds the reading, but entirely behind the scenes.
 * Where the grounding is recorded is the database — `ReferenceCitation` rows are
 * built from the retrieved passages themselves, not from anything the model
 * says — so the model never has to mention, name or cite a source, and cannot
 * leak one by accident.
 *
 * What remains here beyond the reading (emotions, themes, confidence,
 * disclaimers) is internal bookkeeping and is never rendered.
 */

const trimmed = z.string().trim();

/** Accepts `"anxiety"` or `{ label, intensity }` and normalises both. */
const emotionSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string') return { label: value, intensity: 0.5 };
    if (value && typeof value === 'object' && 'label' in value) {
      const record = value as Record<string, unknown>;
      const raw = record.intensity ?? record.score ?? 0.5;
      const numeric = typeof raw === 'number' ? raw : Number(raw);
      return {
        label: String(record.label),
        intensity: Number.isFinite(numeric) ? (numeric > 1 ? numeric / 100 : numeric) : 0.5,
      };
    }
    return value;
  },
  z.object({
    label: trimmed.min(1).max(40),
    intensity: z.number().min(0).max(1).default(0.5),
  }),
);

/** Models sometimes emit 0–100 instead of 0–1 for confidence. */
const confidenceSchema = z.preprocess(
  (value) => {
    const numeric = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(numeric)) return 0.5;
    if (numeric > 1) return Math.min(1, numeric / 100);
    return Math.max(0, numeric);
  },
  z.number().min(0).max(1),
);

const stringList = (max: number, maxLength = 80) =>
  z
    .array(z.union([z.string(), z.object({ label: z.string() }).transform((item) => item.label)]))
    .max(max)
    .default([])
    .transform((items) => items.map((item) => item.trim()).filter((item) => item.length > 0))
    .pipe(z.array(trimmed.min(1).max(maxLength)).max(max));

/**
 * One "what stands out" card.
 *
 * `label` is a few words ("Open water"), `note` is a single short sentence.
 * Both are capped hard: a card that runs long stops being a card.
 */
const standOutSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string') return { label: value, note: '' };
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      return {
        label: String(record.label ?? record.name ?? record.title ?? ''),
        note: String(record.note ?? record.meaning ?? record.text ?? record.sentence ?? ''),
      };
    }
    return value;
  },
  z.object({
    label: trimmed.min(1).max(48),
    note: trimmed.max(240).default(''),
  }),
);

export const interpretationOutputSchema = z.object({
  /** 2–6 evocative words. */
  title: trimmed.min(1).max(80),

  /**
   * The reading itself: 2–4 paragraphs of natural prose, separated by a blank
   * line. Roughly 200–400 words.
   */
  reading: trimmed.min(1).max(6000),

  /**
   * Up to three things worth noticing.
   *
   * Truncated rather than rejected: a model that returns four cards has still
   * produced a usable reading, and failing the whole thing over the fourth card
   * would throw away the work.
   */
  standOut: z
    .array(standOutSchema)
    .default([])
    .transform((items) => items.filter((item) => item.label.length > 0).slice(0, 3)),

  /** One short closing reflection. */
  gentlePerspective: trimmed.max(400).default(''),

  // ---- internal only; never rendered -------------------------------------
  emotions: z.array(emotionSchema).max(8).default([]),
  themes: stringList(10, 60),
  confidence: confidenceSchema,
  disclaimers: stringList(6, 400),
});

export type InterpretationOutput = z.infer<typeof interpretationOutputSchema>;

export class InterpretationValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Interpretation failed schema validation: ${issues.join('; ')}`);
    this.name = 'InterpretationValidationError';
    this.issues = issues;
  }
}

/**
 * Pull a JSON object out of a model response, tolerating markdown fences and
 * leading commentary.
 */
export function extractJsonPayload(raw: string): unknown {
  const text = raw.trim();

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/u);
  const candidate = fenced?.[1]?.trim() ?? text;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  }

  const slice = candidate.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(slice);
  } catch {
    return null;
  }
}

/**
 * Validate and normalise raw model output.
 * Throws `InterpretationValidationError` when the payload cannot be repaired.
 */
export function parseInterpretationResponse(raw: string): InterpretationOutput {
  const payload = extractJsonPayload(raw);
  if (payload === null || typeof payload !== 'object') {
    throw new InterpretationValidationError(['response was not valid JSON']);
  }

  const parsed = interpretationOutputSchema.safeParse(payload);
  if (!parsed.success) {
    throw new InterpretationValidationError(
      parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }

  return parsed.data;
}

/** Mandatory safety language, stored for audit. Never rendered to the reader. */
export const BASE_DISCLAIMERS = [
  'This is one interpretation among several, offered for reflection — not a prediction.',
  'RUYA does not diagnose illness, predict events, or claim that dream imagery proves anything about the future.',
];

/**
 * Phrases that must never appear in a finished interpretation.
 * Used as a last-resort filter over generated text.
 */
const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\bthis will (definitely |certainly )?happen\b/giu, replacement: 'this may be pointing toward' },
  { pattern: /\byou will (die|die soon)\b/giu, replacement: 'this image often accompanies thoughts about endings' },
  { pattern: /\bsomeone will die\b/giu, replacement: 'this image often accompanies thoughts about endings' },
  // Covers "he is cheating", "your partner is cheating", "she's cheating".
  { pattern: /\b(is|are|was|were)\s+cheating\b/giu, replacement: 'may be accompanied by worry about trust' },
  { pattern: /\bcheating on you\b/giu, replacement: 'a worry about trust' },
  { pattern: /\byou are cursed\b/giu, replacement: 'this image is not a statement about your fortune' },
  { pattern: /\bproves? (that )?you (are|have)\b/giu, replacement: 'may reflect' },
  { pattern: /\b(is|are) (a )?medical diagnos/giu, replacement: 'is not a medical diagnosis' },
  { pattern: /\bdefinitely\b/giu, replacement: 'possibly' },
  { pattern: /\bguaranteed\b/giu, replacement: 'possible' },
];

/**
 * Source-referencing language, removed as a safety net.
 *
 * The prompt forbids all of this, and the schema gives the model nowhere to put
 * a citation — but a model that has read a thousand book-grounded responses
 * will occasionally volunteer "According to Miller…" anyway. This is the last
 * line of defence, so no reader can ever be shown a source.
 */
const SOURCE_LEAK_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  // Bracketed citation markers, e.g. "[2]" or "[2, 3]".
  { pattern: /\s*\[\d+(?:\s*,\s*\d+)*\]/gu, replacement: '' },
  // "According to X" / "In this historical source" / "This tradition interprets".
  { pattern: /\baccording to (?:the )?[^.,;:!?]{0,60}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\bin (?:this|the) (?:historical|classical|traditional|old) source[^.,;:!?]{0,40}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\b(?:this|the) tradition (?:interprets|reads|holds|says)[^.,;:!?]{0,40}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\b(?:the |our )?(?:retrieved )?(?:passages?|sources?|references?|corpus|reference library)\b[^.,;:!?]{0,50}?\b(?:suggest|suggests|say|says|show|shows|indicate|indicates|tell|tells)\b[^.,;:!?]{0,20}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\bgrounded in [^.,;:!?]{0,60}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\b(?:dream dictionary|dream book)\b[^.,;:!?]{0,40}?\b(?:reads|says|interprets|holds)\b[^.,;:!?]{0,20}[,;:]?\s*/giu, replacement: '' },
  { pattern: /\bin (?:the )?(?:Freud|Jung|Miller|Artemidorus|Aristotle)[^.,;:!?]{0,40}[,;:]?\s*/giu, replacement: '' },
];

export interface SourceLeakReport {
  text: string;
  /** How many source-referencing fragments were removed. */
  removed: number;
}

/**
 * Strip any source reference that survived generation.
 *
 * Returns a count so the caller can log it: a non-zero value means the prompt
 * is being ignored and is worth investigating, even though the reader never
 * sees the result.
 */
export function stripSourceReferences(text: string): SourceLeakReport {
  let output = text;
  let removed = 0;

  for (const { pattern, replacement } of SOURCE_LEAK_PATTERNS) {
    output = output.replace(pattern, () => {
      removed += 1;
      return replacement;
    });
  }

  /*
   * Tidy the seams the removals can leave behind.
   *
   * Every pattern here excludes newlines. Collapsing `\s{2,}` would flatten the
   * blank lines between paragraphs and turn the reading into one wall of text —
   * the exact thing the format exists to avoid.
   */
  output = output
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/[^\S\n]+([.,;:!?])/g, '$1')
    .replace(/([.!?])[^\S\n]*\1+/g, '$1')
    .replace(/^[^\S\n]*[,;:][^\S\n]*/gm, '')
    .replace(/\(\s*\)/g, '')
    // Never leave more than one blank line between paragraphs.
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text: output, removed };
}

/** Removes certainty language and source references from a finished reading. */
export function softenLanguage(text: string): string {
  let output = text;
  for (const { pattern, replacement } of FORBIDDEN_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return stripSourceReferences(output).text;
}

export function softenInterpretation(output: InterpretationOutput): InterpretationOutput {
  return {
    ...output,
    title: softenLanguage(output.title),
    reading: softenLanguage(output.reading),
    gentlePerspective: softenLanguage(output.gentlePerspective),
    standOut: output.standOut.map((item) => ({
      label: item.label,
      note: softenLanguage(item.note),
    })),
    disclaimers: Array.from(new Set([...BASE_DISCLAIMERS, ...output.disclaimers])).slice(0, 6),
  };
}

export interface ReadingStyleReport {
  words: number;
  paragraphs: number;
  sentences: number;
  /** Typographic and ASCII em-dashes. The prompt treats these as rare. */
  emDashes: number;
  /** Source-referencing fragments that had to be stripped. */
  sourceLeaks: number;
}

/**
 * Style audit for a finished reading.
 *
 * Exists so the "does this actually read like a person?" question can be
 * answered with numbers instead of impressions — em-dash count, paragraph
 * length, and whether any source language had to be stripped.
 */
export function inspectReadingStyle(output: InterpretationOutput): ReadingStyleReport {
  const combined = [output.reading, output.gentlePerspective, ...output.standOut.map((i) => i.note)]
    .filter(Boolean)
    .join('\n\n');

  const paragraphs = output.reading
    .split(/\n{2,}/u)
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    words: (combined.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length,
    paragraphs: paragraphs.length,
    sentences: (combined.match(/[.!?…]+/gu) ?? []).length,
    emDashes: (combined.match(/[—–]|--/gu) ?? []).length,
    sourceLeaks: stripSourceReferences(combined).removed,
  };
}
