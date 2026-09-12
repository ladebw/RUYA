import type { InterpretationStyle } from '@prisma/client';

import {
  SECTION_TRADITIONS,
  humanizeTradition,
  pickMeaningForTradition,
  type SymbolMeaningView,
} from '@/services/symbols/meanings';
import type { ExtractionResult } from '@/services/symbols/extractor';
import type { RetrievedPassage } from '@/services/rag/retrieval';
import { STYLE_SECTIONS } from '@/services/interpretation/prompt';
import {
  BASE_DISCLAIMERS,
  type InterpretationOutput,
} from '@/services/interpretation/schema';

export interface HeuristicInput {
  dreamText: string;
  style: InterpretationStyle;
  extraction: ExtractionResult;
  passages: readonly RetrievedPassage[];
  meanings: Map<string, SymbolMeaningView[]>;
  /** Compact description of recurring material from the dreamer's journal. */
  recurringNote?: string | null;
}

function sentenceCase(value: string): string {
  if (value.length === 0) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function firstSentence(text: string): string {
  const match = text.trim().match(/^[^.!?؟\n]{10,240}[.!?؟]?/u);
  return match ? match[0].trim() : text.trim().slice(0, 200);
}

function joinWithAnd(items: readonly string[]): string {
  const list = items.filter((item) => item.trim().length > 0);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function condenseMeaning(meaning: string, maxLength = 240): string {
  const cleaned = meaning.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;

  const sentences = cleaned.split(/(?<=[.!?])\s+/u);
  let output = '';
  for (const sentence of sentences) {
    if (output.length + sentence.length > maxLength) break;
    output = output.length === 0 ? sentence : `${output} ${sentence}`;
  }

  return output.length > 0 ? output : `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Deterministic local interpretation.
 *
 * This runs whenever no language-model provider is configured, when the model
 * call fails, and in every automated test. It composes a reading from the same
 * inputs the model receives — extracted entities and retrieved reference
 * passages — so the product is fully usable offline and results are
 * reproducible.
 */
export function synthesizeInterpretation(input: HeuristicInput): InterpretationOutput {
  const { extraction, style, passages } = input;
  const topSymbols = extraction.symbols.slice(0, 6);

  const title = buildTitle(topSymbols.map((symbol) => symbol.canonicalName), extraction);

  const summary = buildSummary(input);

  const detectedSymbols = topSymbols.map((symbol) => {
    const meanings = input.meanings.get(symbol.slug) ?? [];
    const preferred = pickMeaningForTradition(meanings, SECTION_TRADITIONS.symbolic);
    const alternative = pickMeaningForTradition(meanings, SECTION_TRADITIONS.psychological);

    const parts: string[] = [];
    if (preferred) parts.push(condenseMeaning(preferred.meaning, 300));
    if (alternative && alternative.tradition !== preferred?.tradition) {
      parts.push(`From a ${humanizeTradition(alternative.tradition).toLowerCase()} angle: ${condenseMeaning(alternative.meaning, 200)}`);
    }
    if (parts.length === 0) {
      parts.push(
        `No reference entry matched this image closely, so it is best read from your own associations: what did the ${symbol.canonicalName.toLowerCase()} connect to for you?`,
      );
    }

    const traditions = Array.from(
      new Set(
        meanings
          .filter((meaning) => meaning.tradition !== 'GENERAL')
          .slice(0, 3)
          .map((meaning) => humanizeTradition(meaning.tradition)),
      ),
    );

    const sources = passages
      .map((passage, index) => ({ passage, index: index + 1 }))
      .filter(({ passage }) => passage.matchedSymbols.includes(symbol.slug))
      .map(({ index }) => index)
      .slice(0, 3);

    return {
      name: symbol.canonicalName,
      context:
        symbol.context ??
        `Appears ${symbol.occurrences} time${symbol.occurrences === 1 ? '' : 's'} in this dream.`,
      meaning: parts.join(' '),
      traditions,
      sources,
    };
  });

  const overall = buildOverall(input);

  const sections = STYLE_SECTIONS[style];
  const interpretation = {
    overall,
    psychological: sections.includes('psychological') ? buildSection(input, 'psychological') : '',
    traditional: sections.includes('traditional') ? buildSection(input, 'traditional') : '',
    jungian: sections.includes('jungian') ? buildSection(input, 'jungian') : '',
    symbolic: sections.includes('symbolic') ? buildSection(input, 'symbolic') : '',
  };

  const reflectionQuestions = buildReflectionQuestions(input);

  const references = passages.slice(0, 6).map((passage, index) => {
    const location = [passage.chapter, passage.section].filter(Boolean).join(' · ');
    const where = [passage.title, location].filter(Boolean).join(', ');
    const what = passage.matchedSymbols.length
      ? `Relevant to ${joinWithAnd(passage.matchedSymbols.slice(0, 3))}`
      : 'Background on this tradition';
    // The source is named in the note so even the deterministic path leaves a
    // traceable attribution rather than an unattributed claim.
    return { index: index + 1, note: `${what} — ${where} (${passage.author})` };
  });

  return {
    title,
    summary,
    detectedSymbols,
    detectedPeople: extraction.people.slice(0, 6),
    detectedPlaces: extraction.places.slice(0, 6),
    emotions: extraction.emotions.slice(0, 5).map((emotion) => ({
      label: emotion.label,
      intensity: emotion.intensity,
    })),
    themes: extraction.themes.slice(0, 6),
    interpretation,
    reflectionQuestions,
    references,
    confidence: computeConfidence(input),
    disclaimers: [...BASE_DISCLAIMERS],
  };
}

function buildTitle(symbolNames: readonly string[], extraction: ExtractionResult): string {
  const primary = symbolNames[0];
  const secondary = symbolNames[1];

  if (primary && secondary) return `${primary} and ${secondary}`;
  if (primary) return `The ${primary.toLowerCase()}`;
  if (extraction.places[0]) return extraction.places[0];
  return 'An untitled dream';
}

function buildSummary(input: HeuristicInput): string {
  const { extraction, dreamText } = input;
  const symbols = extraction.symbols.slice(0, 3).map((symbol) => symbol.canonicalName.toLowerCase());
  const emotions = extraction.emotions.slice(0, 2).map((emotion) => emotion.label);

  const opening = firstSentence(dreamText);

  const focus =
    symbols.length > 0
      ? `The dream centres on ${joinWithAnd(symbols)}.`
      : 'The dream is carried mostly by atmosphere rather than by distinct images.';

  const feeling =
    emotions.length > 0
      ? `The emotional register is largely ${joinWithAnd(emotions)}.`
      : 'Very little explicit emotion is named in the account.';

  return `${opening} ${focus} ${feeling}`.slice(0, 980);
}

function buildOverall(input: HeuristicInput): string {
  const { extraction, style, passages } = input;
  const symbols = extraction.symbols.slice(0, 3);
  const paragraphs: string[] = [];

  const themes = extraction.themes.slice(0, 3);
  paragraphs.push(
    themes.length > 0
      ? `Read as a whole, this dream appears to circle around ${joinWithAnd(themes)}.`
      : 'Read as a whole, this dream is more a mood than a narrative, which is itself worth noticing.',
  );

  for (const symbol of symbols) {
    const meanings = input.meanings.get(symbol.slug) ?? [];
    const preferred = pickMeaningForTradition(meanings, SECTION_TRADITIONS.symbolic);
    if (!preferred) {
      paragraphs.push(
        `The ${symbol.canonicalName.toLowerCase()} has no close match in RUYA's reference library yet, so the most reliable reading is your own association with it.`,
      );
      continue;
    }
    paragraphs.push(
      `In some traditions the ${symbol.canonicalName.toLowerCase()} is associated with ${condenseMeaning(preferred.meaning, 220)}`,
    );
  }

  if (extraction.people.length > 0) {
    paragraphs.push(
      `The presence of ${joinWithAnd(extraction.people.slice(0, 3))} suggests the dream is working on a relationship or on a role you occupy, rather than on an abstract idea.`,
    );
  }

  paragraphs.push(
    `No single reading is definitive here — RUYA presents one interpretation among several. ${STYLE_LABELS[style]} reading, as requested.`,
  );

  if (passages.length > 0) {
    paragraphs.push(
      `This reading draws on ${passages.length} reference passage${passages.length === 1 ? '' : 's'}; where they disagree with each other, that disagreement is worth sitting with rather than resolving quickly.`,
    );
  } else {
    paragraphs.push(
      'No reference passage matched this dream closely enough to cite, so the reading above stays deliberately general.',
    );
  }

  return paragraphs.join('\n\n').slice(0, 3900);
}

const STYLE_LABELS: Record<InterpretationStyle, string> = {
  BALANCED: 'This is a balanced',
  TRADITIONAL: 'This is a traditional',
  PSYCHOLOGICAL: 'This is a psychological',
  JUNGIAN: 'This is a Jungian',
  SYMBOLIC: 'This is a symbolic',
};

function buildSection(
  input: HeuristicInput,
  section: keyof typeof SECTION_TRADITIONS,
): string {
  const traditions = SECTION_TRADITIONS[section];
  const sentences: string[] = [];

  for (const symbol of input.extraction.symbols.slice(0, 4)) {
    const meanings = input.meanings.get(symbol.slug) ?? [];
    const match = pickMeaningForTradition(meanings, traditions);
    if (!match) continue;

    sentences.push(
      `${symbol.canonicalName}: ${condenseMeaning(match.meaning, 320)}`,
    );

    if (match.positiveThemes.length > 0) {
      sentences.push(
        `Where it carries a constructive charge, it is usually read as ${joinWithAnd(match.positiveThemes.slice(0, 3))}; where it carries a difficult one, as ${joinWithAnd((match.negativeThemes.length > 0 ? match.negativeThemes : ['pressure']).slice(0, 3))}.`,
      );
    }

    const rule = match.contextRules[0];
    if (rule) sentences.push(sentenceCase(rule));
  }

  if (sentences.length === 0) {
    return introForSection(section);
  }

  return [introForSection(section), ...sentences].join('\n\n').slice(0, 3900);
}

function introForSection(section: keyof typeof SECTION_TRADITIONS): string {
  switch (section) {
    case 'psychological':
      return 'A contemporary psychological reading would begin with what the dream appears to be processing, rather than with a fixed meaning for each image.';
    case 'traditional':
      return 'Classical interpreters read images against the dreamer\u2019s circumstances rather than in the abstract, and they were explicit that the same image can be read in more than one direction.';
    case 'jungian':
      return 'A Jungian reading treats these images as communications from parts of the psyche that are not under conscious control.';
    case 'symbolic':
      return 'Symbolic and cultural readings vary between communities; what follows is offered as a tradition you may or may not recognise.';
    default:
      return '';
  }
}

function buildReflectionQuestions(input: HeuristicInput): string[] {
  const questions: string[] = [];
  const symbols = input.extraction.symbols;
  const emotions = input.extraction.emotions;

  const first = symbols[0];
  if (first) {
    questions.push(`What did the ${first.canonicalName.toLowerCase()} remind you of emotionally?`);
  }

  const second = symbols[1];
  if (second) {
    questions.push(
      `If the ${second.canonicalName.toLowerCase()} could speak, what would it ask you for?`,
    );
  }

  if (emotions[0]) {
    questions.push(
      `Where does ${emotions[0].label} show up in your waking life at the moment, outside this dream?`,
    );
  }

  if (input.extraction.people[0]) {
    questions.push(
      `Who in your life does ${input.extraction.people[0]} most resemble right now — and in what way?`,
    );
  }

  if (input.extraction.places[0]) {
    questions.push(
      `What is your relationship to ${input.extraction.places[0]} in waking life?`,
    );
  }

  if (input.recurringNote) {
    questions.push('What changed in your life around the time this dream began to repeat?');
  }

  if (questions.length < 3) {
    questions.push('What part of this dream did you least want to look at?');
  }

  return questions.slice(0, 6);
}

function computeConfidence(input: HeuristicInput): number {
  const grounding = Math.min(1, input.passages.length / 4);
  const depth = Math.min(1, input.extraction.wordCount / 120);
  const symbolCoverage = Math.min(1, input.extraction.symbols.length / 4);

  const score = 0.24 + 0.3 * grounding + 0.24 * depth + 0.16 * symbolCoverage;
  return Math.round(Math.min(0.82, Math.max(0.2, score)) * 100) / 100;
}
