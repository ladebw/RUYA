import { z } from 'zod';

/**
 * The structured output contract for dream interpretation.
 *
 * Every model response passes through this schema before anything is saved.
 * The schema is deliberately tolerant about *shape* (models occasionally return
 * a bare string where an object was requested) and strict about *substance*,
 * so validation failures are rare while still guaranteeing the UI always
 * receives usable, typed data.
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

/** Accepts `"Water"` or a full symbol object. */
const symbolSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string') {
      return { name: value, context: '', meaning: '', traditions: [], sources: [] };
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const traditions = record.traditions ?? record.tradition ?? [];
      return {
        name: String(record.name ?? record.symbol ?? record.label ?? ''),
        context: String(record.context ?? record.contextInDream ?? ''),
        meaning: String(record.meaning ?? record.interpretation ?? ''),
        traditions: Array.isArray(traditions)
          ? traditions.map((item) => String(item))
          : [String(traditions)],
        sources: Array.isArray(record.sources)
          ? record.sources
          : typeof record.sources === 'number'
            ? [record.sources]
            : [],
      };
    }
    return value;
  },
  z.object({
    name: trimmed.min(1).max(60),
    context: trimmed.max(400).default(''),
    meaning: trimmed.max(1200).default(''),
    traditions: z.array(z.string().trim().min(1).max(60)).max(6).default([]),
    sources: z
      .preprocess(
        (value) => {
          if (!Array.isArray(value)) return [];
          // Drop values that cannot be a source index instead of failing the
          // whole interpretation — models occasionally emit 0 or a string.
          return value
            .map((item) => Number(item))
            .filter((item) => Number.isInteger(item) && item >= 1 && item <= 50);
        },
        z.array(z.number().int().min(1).max(50)).max(8).default([]),
      ),
  }),
);

const referencesSchema = z
  .array(
    z.object({
      index: z.coerce.number().int().min(1).max(50),
      note: trimmed.max(300).optional().default(''),
    }),
  )
  .max(20)
  .default([]);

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

export const interpretationOutputSchema = z.object({
  title: trimmed.min(1).max(120),
  summary: trimmed.min(1).max(1000),

  detectedSymbols: z.array(symbolSchema).max(14).default([]),
  detectedPeople: stringList(10, 60),
  detectedPlaces: stringList(10, 60),
  emotions: z.array(emotionSchema).max(8).default([]),
  themes: stringList(10, 60),

  interpretation: z.object({
    overall: trimmed.min(1).max(4000),
    psychological: trimmed.max(4000).default(''),
    traditional: trimmed.max(4000).default(''),
    jungian: trimmed.max(4000).default(''),
    symbolic: trimmed.max(4000).default(''),
  }),

  reflectionQuestions: stringList(8, 300),
  references: referencesSchema,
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

/** Mandatory safety language, always attached regardless of model output. */
export const BASE_DISCLAIMERS = [
  'This is one interpretation among several, offered for reflection — not a prediction.',
  'RUYA does not diagnose illness, predict events, or claim that dream imagery proves anything about the future.',
];

/**
 * Phrases that must never appear in a finished interpretation.
 * Used as a last-resort filter over generated text.
 */
const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\bthis will (definitely |certainly )?happen\b/giu, replacement: 'one reading is that this could happen' },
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

/** Removes certainty language that the interpretation rules forbid. */
export function softenLanguage(text: string): string {
  let output = text;
  for (const { pattern, replacement } of FORBIDDEN_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

export function softenInterpretation(output: InterpretationOutput): InterpretationOutput {
  return {
    ...output,
    summary: softenLanguage(output.summary),
    interpretation: {
      overall: softenLanguage(output.interpretation.overall),
      psychological: softenLanguage(output.interpretation.psychological),
      traditional: softenLanguage(output.interpretation.traditional),
      jungian: softenLanguage(output.interpretation.jungian),
      symbolic: softenLanguage(output.interpretation.symbolic),
    },
    detectedSymbols: output.detectedSymbols.map((symbol) => ({
      ...symbol,
      meaning: softenLanguage(symbol.meaning),
      context: softenLanguage(symbol.context),
    })),
    disclaimers: Array.from(new Set([...BASE_DISCLAIMERS, ...output.disclaimers])).slice(0, 6),
  };
}
