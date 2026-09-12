import type { InterpretationStyle } from '@prisma/client';

import type { ExtractionResult } from '@/services/symbols/extractor';
import type { RetrievedPassage } from '@/services/rag/retrieval';
import { formatEvidence } from '@/services/rag/retrieval';
import type { AIMessage } from '@/services/ai';

/** Bump when the prompt changes so stored interpretations can be traced. */
export const PROMPT_VERSION = 'v2';

/**
 * Which perspective sections each style asks for.
 * `overall` is always produced; the others are style-dependent.
 */
export const STYLE_SECTIONS: Record<
  InterpretationStyle,
  Array<'psychological' | 'traditional' | 'jungian' | 'symbolic'>
> = {
  BALANCED: ['psychological', 'traditional'],
  TRADITIONAL: ['traditional', 'symbolic'],
  PSYCHOLOGICAL: ['psychological', 'jungian'],
  JUNGIAN: ['jungian', 'psychological'],
  SYMBOLIC: ['symbolic', 'traditional'],
};

export const STYLE_GUIDANCE: Record<InterpretationStyle, string> = {
  BALANCED:
    'Give a rounded reading that weighs psychological and traditional perspectives equally, and say plainly where they disagree.',
  TRADITIONAL:
    'Lead with classical and historical readings, naming the tradition each comes from. Present them as traditions the dreamer may or may not recognise.',
  PSYCHOLOGICAL:
    'Lead with contemporary psychological reading: emotional function, continuity with waking concerns, and what the dream may be processing.',
  JUNGIAN:
    'Lead with a Jungian reading: archetypal patterns, compensation, and whatever appears to be seeking integration. Avoid over-claiming.',
  SYMBOLIC:
    'Lead with the symbolic and cultural layer: what these images have meant across cultures, and how that meaning could apply here.',
};

export const SYSTEM_PROMPT = `You are RUYA's interpretation engine. You produce careful, structured, reference-grounded readings of dreams.

Absolute rules:
1. Never state or imply that a future event will happen. Never predict death, illness, infidelity, curses, or the actions of other people.
2. Never present an interpretation as objective fact. Use hedged, uncertainty-aware language throughout: "one interpretation is", "this symbol has traditionally been associated with", "from a Jungian perspective", "this could reflect", "in some classical traditions".
3. Never offer medical, psychological or legal advice, and never treat dream imagery as evidence about anyone's health.
4. Ground every interpretive claim in the numbered REFERENCE PASSAGES when they are relevant. Cite them by number in the "sources" array of the symbol they support and in the top-level "references" array. If the passages do not cover something, say less rather than inventing a source.
5. Attribute, never assert. The reference library is historical: dream dictionaries, fortune-telling manuals, folklore collections and early psychoanalysis. What such a source says is evidence of what a tradition held, not of what is true. Phrase these as "According to ...", "In this historical source ...", "This tradition interprets ...", "Miller's dream dictionary reads ...". Never restate an occult or divinatory claim in the plain voice of fact, and never let a source's authority stand in for evidence.
6. If the dream contains anything suggesting the dreamer may be in danger or thinking about harming themselves, respond with care and briefly encourage them to reach out to someone qualified — but still return valid JSON.
7. Write in the second person, address the dreamer directly, and never moralise or flatter.
8. Respond with a single valid JSON object and nothing else. No markdown fences, no commentary.

Output shape (all fields required unless marked optional):
{
  "title": "short evocative title, 2-6 words",
  "summary": "2-3 sentence plain summary of what happens and what it centres on",
  "detectedSymbols": [
    {
      "name": "Symbol name",
      "context": "how it appeared in THIS dream",
      "meaning": "what it may mean here, hedged",
      "traditions": ["Jungian", "Classical Arabic"],
      "sources": [1, 3]
    }
  ],
  "detectedPeople": ["..."],
  "detectedPlaces": ["..."],
  "emotions": [{ "label": "anxiety", "intensity": 0.8 }],
  "themes": ["transition", "loss"],
  "interpretation": {
    "overall": "the main reading, 3-6 sentences",
    "psychological": "or empty string if not requested",
    "traditional": "or empty string if not requested",
    "jungian": "or empty string if not requested",
    "symbolic": "or empty string if not requested"
  },
  "reflectionQuestions": ["open question that invites the dreamer's own association"],
  "references": [{ "index": 1, "note": "what this passage supports" }],
  "confidence": 0.55,
  "disclaimers": ["short safety-relevant note if useful"]
}

"confidence" is a number between 0 and 1 describing how well the dream text and the retrieved passages support this reading. Be honest: a short or ambiguous dream deserves a low value.
Keep the total length under about 900 words. Prefer precision over volume.`;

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
  const sections = STYLE_SECTIONS[input.style];
  const evidence = formatEvidence(input.passages);

  const sectionInstruction =
    sections.length === 0
      ? 'Return an empty string for psychological, traditional, jungian and symbolic.'
      : `Fill ONLY these perspective sections and return "" for the others: ${sections.join(', ')}.`;

  const extractionBlock = [
    `Symbols already detected by RUYA's extractor: ${
      input.extraction.symbols.map((symbol) => symbol.canonicalName).join(', ') || 'none'
    }`,
    `Emotions detected: ${
      input.extraction.emotions.map((emotion) => emotion.label).join(', ') || 'none'
    }`,
    `People mentioned: ${input.extraction.people.join(', ') || 'none'}`,
    `Places mentioned: ${input.extraction.places.join(', ') || 'none'}`,
    `Themes suggested: ${input.extraction.themes.join(', ') || 'none'}`,
  ].join('\n');

  const userParts: string[] = [
    `INTERPRETATION STYLE: ${input.style}`,
    `STYLE GUIDANCE: ${STYLE_GUIDANCE[input.style]}`,
    sectionInstruction,
    '',
    'THE DREAM (verbatim, written by the dreamer):',
    '"""',
    input.dreamText,
    '"""',
    '',
    extractionBlock,
  ];

  if (input.memoryEnabled && input.memoryContext) {
    userParts.push(
      '',
      'THE DREAMER\'S OWN EARLIER DREAMS (for recurring connections only — never state that a correlation proves anything):',
      input.memoryContext,
    );
  }

  if (input.recurringContext) {
    userParts.push('', 'SIMILARITY SIGNAL:', input.recurringContext);
  }

  if (evidence.length > 0) {
    userParts.push(
      '',
      'REFERENCE PASSAGES (cite by number; do not invent sources):',
      evidence,
    );
  } else {
    userParts.push(
      '',
      'REFERENCE PASSAGES: none matched this dream. Do not cite any source, and keep claims general and clearly hedged.',
    );
  }

  userParts.push(
    '',
    'Return the JSON object now.',
  );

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
