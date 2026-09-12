import { describe, expect, it } from 'vitest';

import {
  BASE_DISCLAIMERS,
  InterpretationValidationError,
  extractJsonPayload,
  inspectReadingStyle,
  parseInterpretationResponse,
  softenLanguage,
  stripSourceReferences,
} from '@/services/interpretation/schema';
import { buildInterpretationMessages, SYSTEM_PROMPT } from '@/services/interpretation/prompt';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { buildTaxonomyIndex } from '@/services/symbols/taxonomy';

const READING = [
  'Water is where this dream puts its weight, and the rest of it arranges itself around that. What you felt matters as much as what happened: fear runs underneath the whole thing.',
  'Being lost on open water carries two directions at once. It can hold a sense of possibility, or the feeling of having nothing to steer by. Which one it takes depends on what was already happening for you.',
  'Nothing here says what will happen. Read as a picture of where you are, this is less a warning than a description of something you are already standing in.',
].join('\n\n');

const MINIMAL_VALID = {
  title: 'Adrift in Open Water',
  reading: READING,
  standOut: [
    { label: 'Open water', note: 'It can hold both possibility and the loss of direction.' },
    { label: 'Being lost', note: 'A search for direction rather than a failure.' },
  ],
  gentlePerspective: 'Not knowing the destination is often part of finding a new direction.',
  emotions: [{ label: 'fear', intensity: 0.6 }],
  themes: ['transition'],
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
  it('accepts a reading in the expected shape', () => {
    const parsed = parseInterpretationResponse(JSON.stringify(MINIMAL_VALID));

    expect(parsed.title).toBe('Adrift in Open Water');
    expect(parsed.reading).toBe(READING);
    expect(parsed.standOut).toHaveLength(2);
    expect(parsed.gentlePerspective).toContain('destination');
  });

  it('coerces a bare string into a stand-out card', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({ ...MINIMAL_VALID, standOut: ['Open water', 'No visible shore'] }),
    );

    expect(parsed.standOut.map((item) => item.label)).toEqual(['Open water', 'No visible shore']);
    expect(parsed.standOut[0]?.note).toBe('');
  });

  it('accepts name/meaning aliases for a card', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({
        ...MINIMAL_VALID,
        standOut: [{ name: 'Open water', meaning: 'A space where change and possibility meet.' }],
      }),
    );

    expect(parsed.standOut[0]?.label).toBe('Open water');
    expect(parsed.standOut[0]?.note).toContain('possibility');
  });

  it('never keeps more than three cards', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({
        ...MINIMAL_VALID,
        standOut: [
          { label: 'One', note: 'a' },
          { label: 'Two', note: 'b' },
          { label: 'Three', note: 'c' },
          { label: 'Four', note: 'd' },
        ],
      }),
    );

    expect(parsed.standOut).toHaveLength(3);
  });

  it('normalises a 0-100 confidence to 0-1', () => {
    const parsed = parseInterpretationResponse(JSON.stringify({ ...MINIMAL_VALID, confidence: 72 }));
    expect(parsed.confidence).toBeCloseTo(0.72, 5);
  });

  it('defaults the optional fields rather than failing', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({ title: 'T', reading: 'A single paragraph.' }),
    );

    expect(parsed.standOut).toEqual([]);
    expect(parsed.gentlePerspective).toBe('');
    expect(parsed.themes).toEqual([]);
  });

  it('rejects a payload with no reading', () => {
    expect(() => parseInterpretationResponse(JSON.stringify({ title: 'x' }))).toThrow(
      InterpretationValidationError,
    );
  });

  it('rejects non-JSON output', () => {
    expect(() => parseInterpretationResponse('I cannot help with that.')).toThrow(
      InterpretationValidationError,
    );
  });
});

describe('softenLanguage', () => {
  it('removes certainty language the reading rules forbid', () => {
    expect(softenLanguage('This will definitely happen to you.')).not.toMatch(/definitely/i);
    expect(softenLanguage('It is guaranteed that you will succeed.')).not.toMatch(/guaranteed/i);
  });

  it('never asserts that somebody will die', () => {
    expect(softenLanguage('Someone will die soon.')).not.toMatch(/will die/i);
  });

  it('never asserts that somebody is cheating', () => {
    expect(softenLanguage('Your partner is cheating on you.')).not.toMatch(/is cheating/i);
  });

  it('never states a curse or a medical diagnosis', () => {
    expect(softenLanguage('You are cursed.')).not.toMatch(/you are cursed/i);
    expect(softenLanguage('This proves that you have an illness.')).not.toMatch(/proves that you/i);
  });
});

/**
 * The reader must never be shown where an idea came from. The prompt forbids it
 * and the schema gives the model nowhere to put a citation, but a model trained
 * on book-grounded answers will occasionally volunteer one — so this filter is
 * the last line of defence and is tested hard.
 */
describe('stripSourceReferences', () => {
  it('removes bracketed citation markers', () => {
    const result = stripSourceReferences('Losing teeth is read as disagreeable news [2] or loss [3, 4].');
    expect(result.text).not.toMatch(/\[\d/);
    expect(result.removed).toBeGreaterThan(0);
  });

  it('removes "according to" attributions', () => {
    const result = stripSourceReferences(
      'According to Miller\u2019s dream dictionary, a snake denotes an enemy.',
    );
    expect(result.text).not.toMatch(/according to/i);
    expect(result.text).not.toMatch(/Miller/);
  });

  it('removes talk of sources, passages and the corpus', () => {
    for (const phrase of [
      'The sources suggest that water means change.',
      'The retrieved passages indicate a threshold.',
      'One reading, grounded in the corpus, is that this is a transition.',
      'In this historical source, a door marks a decision.',
      'This tradition interprets the snake as renewal.',
    ]) {
      const cleaned = stripSourceReferences(phrase).text;
      expect(cleaned, phrase).not.toMatch(/sources?|passages?|corpus|grounded|retrieved|tradition interprets/i);
    }
  });

  it('leaves ordinary prose untouched', () => {
    const sentence = 'Open water can reflect a space where emotions and possibility meet.';
    const result = stripSourceReferences(sentence);
    expect(result.text).toBe(sentence);
    expect(result.removed).toBe(0);
  });

  it('does not leave broken punctuation behind', () => {
    const result = stripSourceReferences(
      'According to the old sources, water means change. It can also mean renewal.',
    );
    expect(result.text).not.toMatch(/^\s*[,;:]/);
    expect(result.text).not.toMatch(/\s{2,}/);
    expect(result.text).toMatch(/^Water means change/i);
  });

  /**
   * Regression: tidying whitespace after a removal used `\s{2,}`, which also
   * matched the blank line between paragraphs and flattened the whole reading
   * into one wall of text — precisely the shape the format exists to avoid.
   */
  it('never collapses the blank lines between paragraphs', () => {
    const result = stripSourceReferences(
      [
        'The water is where this dream puts its weight.',
        'According to the sources, the shore is missing, which changes how it reads.',
        'What stays with you is the calm.',
      ].join('\n\n'),
    );

    expect(result.text.split(/\n{2,}/u)).toHaveLength(3);
    expect(result.text).not.toMatch(/according to/i);
  });
});

describe('inspectReadingStyle', () => {
  it('counts words, paragraphs, sentences and em-dashes', () => {
    const report = inspectReadingStyle(
      parseInterpretationResponse(JSON.stringify(MINIMAL_VALID)),
    );

    expect(report.paragraphs).toBe(3);
    expect(report.words).toBeGreaterThan(60);
    expect(report.sentences).toBeGreaterThan(4);
    expect(report.emDashes).toBe(0);
  });

  it('flags em-dashes when a reading leans on them', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({ ...MINIMAL_VALID, reading: 'One thing — and another — and a third—here.' }),
    );
    expect(inspectReadingStyle(parsed).emDashes).toBeGreaterThanOrEqual(2);
  });

  it('reports source leaks that had to be stripped', () => {
    const parsed = parseInterpretationResponse(
      JSON.stringify({ ...MINIMAL_VALID, reading: 'According to the sources, water means change.' }),
    );
    expect(inspectReadingStyle(parsed).sourceLeaks).toBeGreaterThan(0);
  });
});

describe('the system prompt', () => {
  it('forbids prediction, supernatural certainty and advice', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never predict/i);
    expect(SYSTEM_PROMPT).toMatch(/Never state a supernatural or divinatory claim as fact/i);
    expect(SYSTEM_PROMPT).toMatch(/Never give medical, psychological or legal advice/i);
  });

  it('forbids ever mentioning where an idea came from', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never mention where an idea comes from/i);
    expect(SYSTEM_PROMPT).toMatch(/No books, authors, traditions, sources, research, passages/i);
  });

  it('forbids comparing schools of thought', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never set one view against another/i);
  });

  it('asks for a human register and short paragraphs', () => {
    expect(SYSTEM_PROMPT).toMatch(/Two to four short paragraphs/i);
    expect(SYSTEM_PROMPT).toMatch(/Use an em-dash rarely/i);
  });

  it('forbids the tics of automated writing', () => {
    expect(SYSTEM_PROMPT).toMatch(/it is important to note/i);
    expect(SYSTEM_PROMPT).toMatch(/Do not open by restating what the person wrote/i);
  });

  it('requires valid JSON only', () => {
    expect(SYSTEM_PROMPT).toMatch(/Return a single JSON object and nothing else/i);
  });

  it('no longer asks for per-tradition sections', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/"psychological"/);
    expect(SYSTEM_PROMPT).not.toMatch(/"jungian"/);
    expect(SYSTEM_PROMPT).not.toMatch(/"traditional"/);
  });
});

describe('buildInterpretationMessages', () => {
  const extraction = extractDreamEntities(
    'I was in a house with water on the floor and an unlocked door. I felt curious and calm.',
    { index: buildTaxonomyIndex() },
  );

  const passage = {
    chunkId: 'c1',
    documentId: 'd1',
    title: 'Ten Thousand Dreams Interpreted',
    author: 'Gustavus Hindman Miller',
    tradition: 'FOLKLORE' as const,
    content: 'To dream of water foretells a journey.',
    page: null,
    chapter: 'W.',
    section: 'Water',
    source: 'Project Gutenberg eBook #926',
    language: 'en',
    categories: ['dream_interpretation'],
    hasEmbedding: false,
    score: 0.5,
    vectorScore: 0,
    lexicalScore: 0.5,
    symbolOverlap: 1,
    categoryAffinity: 0,
    locationBoost: 0,
    matchedSymbols: ['water'],
  };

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

  it('frames retrieved material as private background the reader must never learn about', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream about water.',
      style: 'BALANCED',
      extraction,
      passages: [passage],
      memoryEnabled: false,
    });

    const userContent = messages[1]?.content ?? '';
    expect(userContent).toContain('BACKGROUND YOU HAVE ALREADY READ');
    expect(userContent).toMatch(/private/i);
    expect(userContent).toMatch(/Never quote it, name it, cite it/i);
    // The background is present, because it is what grounds the reading…
    expect(userContent).toContain('To dream of water foretells a journey.');
  });

  it('never asks the model to cite or reference anything', () => {
    const messages = buildInterpretationMessages({
      dreamText: 'A dream about water.',
      style: 'BALANCED',
      extraction,
      passages: [passage],
      memoryEnabled: false,
    });

    const userContent = messages[1]?.content ?? '';
    expect(userContent).not.toMatch(/cite by number/i);
    expect(userContent).not.toMatch(/REFERENCE PASSAGES/i);
    expect(userContent).not.toMatch(/do not invent sources/i);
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

  it('are stored for audit but never part of the reading', () => {
    const parsed = parseInterpretationResponse(JSON.stringify(MINIMAL_VALID));
    expect(parsed.reading).not.toMatch(/not a prediction/i);
  });
});
