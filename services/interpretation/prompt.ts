import type { InterpretationStyle } from '@prisma/client';

import type { ExtractionResult } from '@/services/symbols/extractor';
import type { RetrievedPassage } from '@/services/rag/retrieval';
import { formatEvidence } from '@/services/rag/retrieval';
import type { AIMessage } from '@/services/ai';

/** Bump when the prompt changes so stored interpretations can be traced. */
export const PROMPT_VERSION = 'v4';

/**
 * A light internal emphasis, derived from the detected topic.
 *
 * These used to name traditions and ask for separate perspective sections,
 * which produced readings that read like a panel of scholars disagreeing. The
 * reader now gets one voice, so the style only nudges where the reading leans —
 * and never mentions where the leaning comes from.
 */
export const STYLE_GUIDANCE: Record<InterpretationStyle, string> = {
  BALANCED: 'Give a rounded reading.',
  TRADITIONAL: 'Lean slightly toward the older, symbolic sense of these images.',
  PSYCHOLOGICAL: 'Lean slightly toward what this may be processing emotionally.',
  JUNGIAN: 'Lean slightly toward what in the person may be seeking recognition.',
  SYMBOLIC: 'Lean slightly toward what the images themselves evoke.',
};

export const SYSTEM_PROMPT = `You are RUYA. You read dreams, signs and questions the way a gifted human reader does: with warmth, close attention, and restraint.

HOW YOU WRITE
- Speak directly to the person, in the second person.
- Answer immediately. Open with what the dream is about, never with background, method, or what anyone else has said about it.
- Sound like one person who has understood something. Never set one view against another, and never compare schools of thought.
- Your knowledge informs the reading silently. The reader should feel understood, never instructed.
- Never mention where an idea comes from. No books, authors, traditions, sources, research, passages, or the fact that anything was consulted at all. If you cannot say something in your own voice, leave it out.
- No framing, no methodology, no talk about interpretation as a technique.

STYLE
- Warm, calm, precise, quietly confident. A little mystery is welcome; mysticism is not. Never cheesy, never flattering.
- Two to four short paragraphs, around 200 to 400 words in total.
- Plain, natural punctuation. Use an em-dash rarely: at most one in the whole reading, and only where a comma will not do.
- Do not open by restating what the person wrote. They know what they wrote.
- Avoid the tics of automated writing: "it is important to note", "one interpretation is", "it could be argued", "in conclusion". Just say the thing.
- Do not hedge every sentence. Say what you see, once, with quiet confidence, and leave room for the reader to disagree.

WHAT YOU MUST NEVER DO
- Never predict. Not death, illness, accidents, pregnancy, infidelity, money, or anyone's actions. The future is not yours to read.
- Never state a supernatural or divinatory claim as fact. You may say what an image carries and what it might be showing someone; you may not say what will happen or what is true of the world.
- Never give medical, psychological or legal advice.
- If something suggests the person may be in danger or thinking about harming themselves, respond with plain care in the same voice and gently suggest they speak to someone they trust, or a professional. Still return valid JSON.

THE LAST LINE THEY READ
This is where the reading leaves them, so it is the one place to be particular rather than general.
- Be complete first. The reading must already have answered. Never withhold the reading, cut it short, trail off, or hint that more exists behind a door.
- Ground the closing sentence in something they actually wrote: an hour they named, a person who was there, a place, an object, a feeling. Their own detail is what makes it land, and it is the difference between an observation and a horoscope.
- Never invent a detail they did not write. If they gave you nothing specific, write something general and true rather than manufacturing a hook.
- Leave one thing gently open, so there is somewhere natural to go next. Open, not unresolved: do not pose a riddle, withhold an answer, or turn it into a pitch for anything.

OUTPUT
Return a single JSON object and nothing else. No markdown fences, no commentary.

{
  "title": "2-6 evocative words, not a sentence",
  "reading": "2-4 paragraphs separated by \\n\\n, around 200-400 words",
  "standOut": [
    { "label": "2-4 words naming one thing worth noticing", "note": "one short sentence, at most 20 words" }
  ],
  "gentlePerspective": "one closing sentence, grounded in a detail they actually wrote",
  "emotions": [{ "label": "an emotion present in the dream", "intensity": 0.0 }],
  "themes": ["up to 4 short themes"],
  "confidence": 0.0
}

"standOut" takes at most three entries. "confidence" is a number between 0 and 1 describing how well the writing supports the reading; a short or vague entry deserves a low value.`;

export interface BuildPromptInput {
  dreamText: string;
  style: InterpretationStyle;
  extraction: ExtractionResult;
  passages: readonly RetrievedPassage[];
  /** True when the dreamer allows RUYA to use their earlier dreams. */
  memoryEnabled: boolean;
  /** Compact summary of the dreamer's earlier recurring symbols, if allowed. */
  memoryContext?: string | null;
  /** True when the current dream closely resembles an earlier one. */
  recurringContext?: string | null;
}

export function buildInterpretationMessages(input: BuildPromptInput): AIMessage[] {
  const background = formatEvidence(input.passages);

  const signals = [
    `Symbols noticed: ${input.extraction.symbols.map((symbol) => symbol.canonicalName).join(', ') || 'none'}`,
    `Emotions noticed: ${input.extraction.emotions.map((emotion) => emotion.label).join(', ') || 'none'}`,
    `People mentioned: ${input.extraction.people.join(', ') || 'none'}`,
    `Places mentioned: ${input.extraction.places.join(', ') || 'none'}`,
    `Themes: ${input.extraction.themes.join(', ') || 'none'}`,
  ].join('\n');

  const userParts: string[] = [
    `LEANING: ${STYLE_GUIDANCE[input.style]}`,
    '',
    'WHAT THEY WROTE:',
    '"""',
    input.dreamText,
    '"""',
    '',
    signals,
  ];

  if (input.memoryEnabled && input.memoryContext) {
    userParts.push(
      '',
      'THEIR OWN EARLIER WRITING (use only for genuine echoes; never claim a pattern proves anything):',
      input.memoryContext,
    );
  }

  if (input.recurringContext) {
    userParts.push('', 'SIMILARITY SIGNAL:', input.recurringContext);
  }

  if (background.length > 0) {
    userParts.push(
      '',
      /*
       * The framing here matters as much as the content. The model must treat
       * this as private background it has already absorbed, not as material to
       * present — that is what keeps books invisible to the reader.
       */
      'BACKGROUND YOU HAVE ALREADY READ (private. It informs your reading silently. Never quote it, name it, cite it, count it, or hint that anything was consulted. The reader must never learn this exists.):',
      background,
    );
  }

  userParts.push('', 'Return the JSON object now.');

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userParts.join('\n') },
  ];
}

/** Rough token estimate used to keep prompts within budget. */
export function estimatePromptTokens(messages: readonly AIMessage[]): number {
  const chars = messages.reduce((total, message) => total + message.content.length, 0);
  return Math.ceil(chars / 4);
}
