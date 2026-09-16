import { describe, expect, it } from 'vitest';

import { synthesizeInterpretation } from '@/services/interpretation/heuristic';
import { SYSTEM_PROMPT } from '@/services/interpretation/prompt';
import type { HeuristicInput } from '@/services/interpretation/heuristic';
import { extractDreamEntities } from '@/services/symbols/extractor';

function compose(dreamText: string, recurringNote: string | null = null) {
  const input: HeuristicInput = {
    dreamText,
    style: 'BALANCED',
    extraction: extractDreamEntities(dreamText),
    passages: [],
    meanings: new Map(),
    recurringNote,
  };
  return synthesizeInterpretation(input);
}

/**
 * The closing line is where a reading leaves someone.
 *
 * These guard the two ways it can go wrong: being so general it could belong to
 * any dream, and inventing a detail the reader never wrote in order to sound
 * particular.
 */
describe('the closing line is grounded in what the reader wrote', () => {
  it('meets an hour the reader actually named', () => {
    const output = compose('I woke at about 2 am and could not move. It was dark.');
    expect(output.gentlePerspective).toContain('2 AM');
  });

  it('meets a person the reader actually mentioned', () => {
    const output = compose('My sister was standing at the end of the corridor.');
    expect(output.gentlePerspective?.toLowerCase()).toContain('your sister');
  });

  it('reads naturally for a person who is not a relation', () => {
    // "your stranger" would be worse than saying nothing.
    const output = compose('A stranger was standing at the end of the corridor.');
    expect(output.gentlePerspective?.toLowerCase()).toContain('the stranger');
  });

  it('meets a place the reader actually mentioned', () => {
    const output = compose('I was walking through a garden I have never seen.');
    expect(output.gentlePerspective?.toLowerCase()).toContain('the garden');
  });

  it('prefers the most particular detail available', () => {
    // An hour beats a person beats a place, because it is the more specific
    // thing to be able to name back to someone.
    const output = compose('At 3:15 am my mother was in the kitchen.');
    expect(output.gentlePerspective).toContain('3:15 AM');
  });
});

describe('the closing line never invents a detail', () => {
  it('does not manufacture an hour when none was given', () => {
    const output = compose('It was dark and I was somewhere I did not know.');
    expect(output.gentlePerspective ?? '').not.toMatch(/\d{1,2}\s*(AM|PM)/i);
  });

  it('does not name a person when none was mentioned', () => {
    const output = compose('It was dark and I was somewhere I did not know.');
    expect(output.gentlePerspective ?? '').not.toMatch(/mother|father|sister|brother|friend/i);
  });

  it('still closes with something true when nothing specific was written', () => {
    const output = compose('Dark.');
    expect(output.gentlePerspective).toBeTruthy();
    expect((output.gentlePerspective ?? '').length).toBeGreaterThan(20);
  });
});

describe('the closing line stays an observation', () => {
  it('is a single sentence', () => {
    for (const text of [
      'I woke at about 2 am and could not move.',
      'My sister was standing at the end of the corridor.',
      'Dark.',
    ]) {
      const line = compose(text).gentlePerspective ?? '';
      // At most one terminal mark: it is one sentence, not a paragraph.
      expect((line.match(/[.!?](\s|$)/g) ?? []).length).toBeLessThanOrEqual(1);
    }
  });

  it('never withholds the reading to create a hook', () => {
    const output = compose('I woke at about 2 am and could not move. It was dark.');
    // The reading itself is complete before the closing line is reached.
    expect(output.reading.split(/\n{2,}/u).length).toBeGreaterThanOrEqual(2);
    expect(output.reading.toLowerCase()).not.toContain('to be continued');
    expect(output.reading.toLowerCase()).not.toContain('unlock');
  });
});

describe('the model is told how to write the closing line', () => {
  it('asks for a detail the reader actually wrote', () => {
    expect(SYSTEM_PROMPT).toMatch(/something they actually wrote/i);
  });

  it('forbids inventing a detail', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never invent a detail they did not write/i);
  });

  it('requires the reading to be complete before the closing line', () => {
    expect(SYSTEM_PROMPT).toMatch(/Be complete first/i);
    expect(SYSTEM_PROMPT).toMatch(/Never withhold the reading/i);
  });

  it('forbids turning it into a riddle or a pitch', () => {
    expect(SYSTEM_PROMPT).toMatch(/do not pose a riddle/i);
  });

  it('keeps the closing line to one sentence', () => {
    expect(SYSTEM_PROMPT).toMatch(/"gentlePerspective": "one closing sentence/i);
  });
});
