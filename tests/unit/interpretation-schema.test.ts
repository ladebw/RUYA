import { describe, expect, it } from 'vitest';

import {
  BASE_DISCLAIMERS,
  InterpretationValidationError,
  extractJsonPayload,
  parseInterpretationResponse,
  softenLanguage,
} from '@/services/interpretation/schema';
import { buildInterpretationMessages, STYLE_SECTIONS, SYSTEM_PROMPT } from '@/services/interpretation/prompt';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { buildTaxonomyIndex } from '@/services/symbols/taxonomy';

const MINIMAL_VALID = {
  title: 'The house with the unlocked door',
  summary: 'A familiar house, shallow water in the hallway, and a door that opens onto rain.',
  detectedSymbols: [
    {
      name: 'Door',
      context: 'A door at the end of the hall was unlocked.',
      meaning: 'This symbol has traditionally been associated with thresholds.',
      traditions: ['Jungian', 'Classical Arabic'],
      sources: [1],
    },
  ],
  detectedPeople: ['Mother'],
  detectedPlaces: ['House'],
  emotions: [{ label: 'curiosity', intensity: 0.6 }],
  themes: ['transition'],
  interpretation: {
    overall: 'One interpretation is that this dream concerns a threshold the dreamer is considering.',
    psychological: 'This could reflect an appetite for change.',
  },
  reflectionQuestions: ['What did the door remind you of emotionally?'],
  references: [{ index: 1, note: 'Thresholds' }],
  confidence: 0.6,
  disclaimers: [],
};

describe('extractJsonPayload', () => {
  it('parses a bare JSON object', () => {
    expect(extractJsonPayload('{"a":1}')).toEqual({ a: 1 });
  });

  it('parses JSON inside a markdown fence', () => {
    expect(extractJsonPayload('Here you go:\n```json\n{"a":1}\n```\n')).toEqual({ a: 1 });
  });

  it('ignores leading commentary', () => {
    expect(extractJsonPayload('Sure! {"a":1} hope that helps')).toEqual({ a: 1 });
  });

  it('returns null for unparseable input', () => {
    expect(extractJsonPayload('not json at all')).toBeNull();
  });
});

describe('parseInterpretationResponse', () => {
  it('accepts a well-formed payload', () => {
    const parsed = parseInterpretationResponse(JSON.stringify(MINIMAL_VALID));
    expect(parsed.title).toBe('The house with the unlocked door');
    expect(parsed.detectedSymbols).toHaveLength(1);
    expect(parsed.emotions[0]?.label).toBe('curiosity');
  });

  it('coerces bare strings where objects were requested', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({
        ...MINIMAL_VALID,
        detectedSymbols: ['Water', 'Door'],
        emotions: ['anxiety', 'relief'],
      }),
    );

    expect(parsed.detectedSymbols.map((symbol) => symbol.name)).toEqual(['Water', 'Door']);
    expect(parsed.emotions.map((emotion) => emotion.label)).toEqual(['anxiety', 'relief']);
    expect(parsed.emotions[0]?.intensity).toBe(0.5);
  });

  it('normalises a 0-100 confidence to 0-1', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({ ...MINIMAL_VALID, confidence: 72 }),
    );
    expect(parsed.confidence).toBeCloseTo(0.72, 5);
  });

  it('defaults missing perspective sections to empty strings', () => {
    const parsed = parseInterpretationResponse(JSON.stringify(MINIMAL_VALID));
    expect(parsed.interpretation.traditional).toBe('');
    expect(parsed.interpretation.jungian).toBe('');
    expect(parsed.interpretation.symbolic).toBe('');
  });

  it('rejects a payload with no interpretation', () => {
    expect(() =>
      parseInterpretationResponse(JSON.stringify({ title: 'x', summary: 'y' })),
    ).toThrow(InterpretationValidationError);
  });

  it('rejects non-JSON output', () => {
    expect(() => parseInterpretationResponse('I cannot help with that.')).toThrow(
      InterpretationValidationError,
    );
  });

  it('drops sources that are not positive integers', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({
        ...MINIMAL_VALID,
        detectedSymbols: [{ ...MINIMAL_VALID.detectedSymbols[0], sources: [0, -2, 3] }],
      }),
    );
    expect(parsed.detectedSymbols[0]?.sources).toEqual([3]);
  });
});

describe('softenLanguage', () => {
  it('removes certainty language the interpretation rules forbid', () => {
    expect(softenLanguage('This will definitely happen to you.')).not.toMatch(/definitely/i);
    expect(softenLanguage('It is guaranteed that you will succeed.')).not.toMatch(/guaranteed/i);
  });

  it('never asserts that somebody will die', () => {
    const output = softenLanguage('Someone will die soon.');
    expect(output).not.toMatch(/will die/i);
  });

  it('never asserts that somebody is cheating', () => {
    const output = softenLanguage('Your partner is cheating on you.');
    expect(output).not.toMatch(/is cheating/i);
  });

  it('never states a curse or a medical diagnosis', () => {
    expect(softenLanguage('You are cursed.')).not.toMatch(/you are cursed/i);
    expect(softenLanguage('This proves that you have an illness.')).not.toMatch(/proves that you/i);
  });
});

describe('safety rules in the system prompt', () => {
  it('instructs the model against prediction and certainty', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never state or imply that a future event will happen/i);
    expect(SYSTEM_PROMPT).toMatch(/Never present an interpretation as objective fact/i);
    expect(SYSTEM_PROMPT).toMatch(/Never offer medical, psychological or legal advice/i);
  });

  it('requires valid JSON only', () => {
    expect(SYSTEM_PROMPT).toMatch(/single valid JSON object/i);
  });
});

describe('buildInterpretationMessages', () => {
  const extraction = extractDreamEntities(
    'I was in a house with water on the floor and an unlocked door. I felt curious and calm.',
    { index: buildTaxonomyIndex() },
  );

  it('produces a system and user message', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'I was in a house with water on the floor.',
      style: 'BALANCED',
      extraction,
      passages: [],
      memoryEnabled: false,
    });

    expect(messages).toHaveLength(2);
    expect(messages[0]?.role).toBe('system');
    expect(messages[1]?.role).toBe('user');
  });

  it('names only the perspective sections the style requests', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream.',
      style: 'JUNGIAN',
      extraction,
      passages: [],
      memoryEnabled: false,
    });

    const userContent = messages[1]?.content ?? '';
    expect(userContent).toContain(STYLE_SECTIONS.JUNGIAN.join(', '));
    expect(userContent).not.toContain('symbolic, traditional');
  });

  it('tells the model not to cite when there are no passages', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream.',
      style: 'BALANCED',
      extraction,
      passages: [],
      memoryEnabled: false,
    });

    expect(messages[1]?.content).toContain('none matched this dream');
  });

  it('omits the dreamer history when memory is disabled', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream.',
      style: 'BALANCED',
      extraction,
      passages: [],
      memoryEnabled: false,
      memoryContext: 'Water appeared 6 times.',
    });

    expect(messages[1]?.content).not.toContain('Water appeared 6 times');
  });

  it('includes the dreamer history when memory is enabled', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream.',
      style: 'BALANCED',
      extraction,
      passages: [],
      memoryEnabled: true,
      memoryContext: 'Water appeared 6 times.',
    });

    expect(messages[1]?.content).toContain('Water appeared 6 times');
  });
});

describe('base disclaimers', () => {
  it('always carry the no-prediction and no-diagnosis statements', () => {
    expect(BASE_DISCLAIMERS.join(' ')).toMatch(/not a prediction/i);
    expect(BASE_DISCLAIMERS.join(' ')).toMatch(/does not diagnose/i);
  });
});
