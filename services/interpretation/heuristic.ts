import type { InterpretationStyle } from '@prisma/client';

import {
  pickMeaningForTradition,
  type SymbolMeaningView,
} from '@/services/symbols/meanings';
import type { ExtractionResult } from '@/services/symbols/extractor';
import type { RetrievedPassage } from '@/services/rag/retrieval';
import {
  BASE_DISCLAIMERS,
  softenLanguage,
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

function condense(text: string, maxLength: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

function joinWithAnd(items: readonly string[]): string {
  const list = items.map((item) => item.trim()).filter((item) => item.length > 0);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * Deterministic local reading.
 *
 * Runs whenever no language-model provider is configured, when the model call
 * fails, and in every automated test. It composes the same *shape* the model is
 * asked for — a title, a few paragraphs, a few things worth noticing, one
 * closing line — from the material RUYA already has.
 *
 * It composes from themes and context rules rather than from stored meaning
 * sentences, because those sentences are written in the register of a reference
 * work. Assembling them produced prose that read like a citation. Themes are
 * already the distilled idea, so the fallback sounds like a person instead of a
 * bibliography, and never mentions where anything came from.
 */
export function synthesizeInterpretation(input: HeuristicInput): InterpretationOutput {
  const { extraction } = input;
  const topSymbols = extraction.symbols.slice(0, 3);

  const reading = buildReading(input);
  const standOut = buildStandOut(input);
  const gentlePerspective = buildGentlePerspective(input);

  return {
    title: buildTitle(topSymbols.map((symbol) => symbol.canonicalName), extraction),
    reading,
    standOut,
    gentlePerspective,
    emotions: extraction.emotions.slice(0, 5).map((emotion) => ({
      label: emotion.label,
      intensity: emotion.intensity,
    })),
    themes: extraction.themes.slice(0, 4),
    confidence: computeConfidence(input),
    disclaimers: [...BASE_DISCLAIMERS],
  };
}

function buildTitle(symbolNames: readonly string[], extraction: ExtractionResult): string {
  const primary = symbolNames[0];
  const secondary = symbolNames[1];

  if (primary && secondary) return `${sentenceCase(primary)} and ${sentenceCase(secondary)}`;
  if (primary) return sentenceCase(primary);
  if (extraction.places[0]) return extraction.places[0];
  return 'Something Without a Name';
}

/** The best available meaning for an image, whatever its tradition. */
function meaningFor(input: HeuristicInput, slug: string): SymbolMeaningView | null {
  const meanings = input.meanings.get(slug) ?? [];
  if (meanings.length === 0) return null;
  return (
    pickMeaningForTradition(meanings, ['CULTURAL', 'MYTHOLOGY', 'FOLKLORE', 'GENERAL']) ??
    meanings[0] ??
    null
  );
}

function buildReading(input: HeuristicInput): string {
  const { extraction } = input;
  const symbols = extraction.symbols.slice(0, 3);
  const themes = extraction.themes.slice(0, 3);
  const emotions = extraction.emotions.slice(0, 2).map((emotion) => emotion.label);
  const paragraphs: string[] = [];

  // 1 — what the dream is about, and the feeling underneath it.
  const focal = symbols[0]?.canonicalName.toLowerCase();
  const opening = focal
    ? `${sentenceCase(focal)} is where this dream puts its weight, and the rest of it arranges itself around that.`
    : 'This one is more atmosphere than story, which is worth noticing in itself.';
  const feeling =
    emotions.length > 0
      ? ` What you felt matters as much as what happened: ${joinWithAnd(emotions)} runs underneath the whole thing.`
      : '';
  const circling =
    themes.length > 0 ? ` It keeps circling ${joinWithAnd(themes)}.` : '';
  paragraphs.push(`${opening}${feeling}${circling}`);

  // 2 — the images themselves, in plain terms.
  const imageSentences = symbols
    .map((symbol) => {
      const meaning = meaningFor(input, symbol.slug);
      if (!meaning) return '';
      const positives = meaning.positiveThemes.slice(0, 2);
      const negatives = meaning.negativeThemes.slice(0, 2);
      const name = symbol.canonicalName.toLowerCase();

      if (positives.length > 0 && negatives.length > 0) {
        return `${sentenceCase(name)} carries two directions at once, ${joinWithAnd(positives)} on one side and ${joinWithAnd(negatives)} on the other. Which one it takes depends on what it was doing in the dream, and on what was already happening for you.`;
      }
      if (positives.length > 0) {
        return `${sentenceCase(name)} tends to carry ${joinWithAnd(positives)}.`;
      }
      if (negatives.length > 0) {
        return `${sentenceCase(name)} tends to carry the weight of ${joinWithAnd(negatives)}.`;
      }
      const rule = meaning.contextRules[0];
      return rule ? sentenceCase(condense(rule, 180)) : '';
    })
    .filter((sentence) => sentence.length > 0);

  if (imageSentences.length > 0) paragraphs.push(imageSentences.join(' '));

  // 3 — relationships and places, when the dream named any.
  if (extraction.people.length > 0) {
    paragraphs.push(
      `With ${joinWithAnd(extraction.people.slice(0, 2))} in it, this is less about an idea than about a role you occupy or a relationship you are still working out.`,
    );
  }

  // 4 — what it may be pointing at, said warmly rather than defensively.
  const direction = focal
    ? `Read as a picture of where you are, the ${focal} describes something you are already standing in rather than warning you about something ahead.`
    : 'Read as a picture of where you are, this describes something you are already standing in rather than warning you about something ahead.';
  paragraphs.push(direction);

  return paragraphs.slice(0, 4).join('\n\n');
}

/** Up to three things worth noticing, one short sentence each. */
function buildStandOut(input: HeuristicInput): InterpretationOutput['standOut'] {
  const cards: InterpretationOutput['standOut'] = [];

  for (const symbol of input.extraction.symbols.slice(0, 3)) {
    const meaning = meaningFor(input, symbol.slug);
    const positives = meaning?.positiveThemes ?? [];
    const negatives = meaning?.negativeThemes ?? [];

    let note: string;
    if (positives.length > 0 && negatives.length > 0) {
      note = `It can hold ${joinWithAnd(positives)}, or the undertow of ${joinWithAnd(negatives)}.`;
    } else if (positives.length > 0) {
      note = `It tends to carry ${joinWithAnd(positives)}.`;
    } else if (negatives.length > 0) {
      note = `It tends to carry the weight of ${joinWithAnd(negatives)}.`;
    } else {
      const rule = meaning?.contextRules[0];
      note = rule
        ? sentenceCase(condense(rule, 140))
        : 'Read it against what was already happening for you.';
    }

    cards.push({ label: sentenceCase(symbol.canonicalName), note: softenLanguage(note) });
  }

  if (cards.length === 0) {
    const emotion = input.extraction.emotions[0];
    cards.push({
      label: 'The feeling',
      note: emotion
        ? `${sentenceCase(emotion.label)} is the clearest signal in it.`
        : 'The mood is doing more work here than any single image.',
    });
  }

  return cards.slice(0, 3);
}

/** A clock time the reader actually put in their own words. */
function mentionedClock(text: string): string | null {
  const match = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i);
  if (!match) return null;
  const hour = match[1];
  const minutes = match[2];
  const meridiem = (match[3] ?? '').replace(/\./g, '').toLowerCase();
  return `${hour}${minutes ? `:${minutes}` : ''} ${meridiem.toUpperCase()}`;
}

/**
 * People the reader would say "your" about.
 *
 * The lexicon matches bare nouns, so the closing line has to put the article
 * back: "your sister" reads as someone speaking to them, "the sister" does not,
 * while "the stranger" is the other way round.
 */
const RELATION_WORDS = new Set([
  'mother', 'mom', 'mum', 'father', 'dad', 'sister', 'brother', 'son', 'daughter',
  'grandmother', 'grandfather', 'aunt', 'uncle', 'cousin', 'wife', 'husband',
  'partner', 'friend', 'boyfriend', 'girlfriend', 'colleague', 'boss', 'teacher',
  'child', 'baby', 'family',
]);

function personPhrase(person: string): string {
  const word = person.toLowerCase();
  return RELATION_WORDS.has(word) ? `Your ${word}` : `The ${word}`;
}

/**
 * The last line of the reading.
 *
 * It works hardest when it is built from something the reader actually wrote,
 * so this reaches for the most particular thing available — an hour they named,
 * a person who was there, a place, a feeling — before falling back to a general
 * line. Nothing here is invented: every branch is conditioned on the extraction
 * having found that detail in their own words, which is the difference between
 * an observation and a manufactured hook.
 *
 * It stays an observation, in one sentence. The reading has already answered by
 * this point, and the line opens a direction rather than withholding one.
 */
function buildGentlePerspective(input: HeuristicInput): string {
  const focal = input.extraction.symbols[0]?.canonicalName.toLowerCase();
  const emotion = input.extraction.emotions[0]?.label;
  const person = input.extraction.people[0];
  const place = input.extraction.places[0];
  const clock = mentionedClock(input.dreamText);

  if (clock) {
    return `The hour you named may be carrying more than the rest of it, so it is worth noticing what you felt at ${clock}.`;
  }
  if (person) {
    return `${personPhrase(person)} may be the part worth staying with, and what they were doing there is often what opens a dream.`;
  }
  if (place) {
    return `The ${place} is doing quiet work here, and what it means to you is the part no one else could read.`;
  }
  if (input.recurringNote) {
    return 'That it keeps returning may be the point, asking for attention rather than for an answer.';
  }
  if (emotion) {
    return `The ${emotion} is worth trusting as the truest thing in it, since it usually points at something still live for you.`;
  }
  if (focal) {
    return `What the ${focal} means to you specifically is likely the part that matters most.`;
  }
  return 'What stayed with you after waking is usually a better guide than any single image.';
}

function computeConfidence(input: HeuristicInput): number {
  const grounding = Math.min(1, input.passages.length / 4);
  const depth = Math.min(1, input.extraction.wordCount / 120);
  const symbolCoverage = Math.min(1, input.extraction.symbols.length / 4);

  const score = 0.24 + 0.3 * grounding + 0.24 * depth + 0.16 * symbolCoverage;
  return Math.round(Math.min(0.82, Math.max(0.2, score)) * 100) / 100;
}
