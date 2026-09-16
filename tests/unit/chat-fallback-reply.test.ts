import { describe, expect, it } from 'vitest';

import { composeFallbackReply } from '@/services/reading/chat-prompt';

/**
 * The reply when no model is available.
 *
 * This is the path that actually answers in this environment, and it has now
 * been wrong in two directions: it used to print retrieved dictionary text, and
 * then it over-corrected into interviewing the reader instead of reading for
 * them. These pin the second fix.
 */

const READING = {
  standOut: [
    { label: 'Night', note: 'It can hold rest and depth, or the undertow of fear and isolation.' },
    { label: 'The feeling', note: 'The mood is doing more work here than any single image.' },
  ],
  perspective: 'Not knowing yet what it is asking of you is a normal place to be.',
};

/** The stock non-answers the brief calls out by name. */
const EVASIONS = [
  /what did it mean to you/i,
  /tell me what you noticed/i,
  /how did you feel/i,
  /what do you think/i,
  /can you clarify/i,
  /say more and i('|)ll/i,
  /say what you noticed/i,
];

function assertSubstantive(reply: string) {
  expect(reply.trim().length).toBeGreaterThan(0);
  for (const evasion of EVASIONS) {
    expect(reply, `evasive: ${reply}`).not.toMatch(evasion);
  }
}

function words(reply: string) {
  return reply.split(/\s+/).filter(Boolean).length;
}

describe('the fallback reads for the reader instead of interviewing them', () => {
  it('case A — "So continue pls" continues the reading', () => {
    const reply = composeFallbackReply({
      question: 'So continue pls',
      speculative: false,
      ...READING,
    });

    assertSubstantive(reply);
    // It says something about the reading, not a request to explain it.
    expect(reply).toMatch(/reading/i);
    expect(words(reply)).toBeGreaterThan(15);
  });

  it('case B — "I wanna know more about my self" gives an observation', () => {
    const reply = composeFallbackReply({
      question: 'I wanna know more about my self',
      speculative: false,
      ...READING,
    });

    assertSubstantive(reply);
    expect(reply).toMatch(/about you/i);
  });

  it('case C — "Tell me more" continues', () => {
    const reply = composeFallbackReply({ question: 'Tell me more', speculative: false, ...READING });
    assertSubstantive(reply);
    expect(words(reply)).toBeGreaterThan(15);
  });

  it('case D — "What does this say about me?" interprets', () => {
    const reply = composeFallbackReply({
      question: 'What does this say about me?',
      speculative: false,
      ...READING,
    });

    assertSubstantive(reply);
    expect(reply).toMatch(/about you/i);
  });

  it('case F — a new detail is integrated with the reading', () => {
    const reply = composeFallbackReply({
      question: 'I woke up around 2am',
      speculative: false,
      ...READING,
    });

    assertSubstantive(reply);
    expect(reply).toContain('2 AM');
    expect(reply).toMatch(/night/i);
  });
});

describe('the fallback stays short and never dumps references', () => {
  it('keeps every branch within the conversational budget', () => {
    const questions = [
      'So continue pls',
      'Tell me more',
      'I wanna know more about my self',
      'What does this say about me?',
      'Why?',
      'I woke up around 2am',
      'something else entirely',
    ];

    for (const question of questions) {
      const reply = composeFallbackReply({ question, speculative: false, ...READING });
      expect(words(reply), `${question} -> ${reply}`).toBeLessThanOrEqual(70);
      assertSubstantive(reply);
    }
  });

  it('never prints reference material', () => {
    const reply = composeFallbackReply({
      question: 'So continue pls',
      speculative: false,
      ...READING,
    });

    for (const leak of ['nettle', 'niece', 'according to', 'passage', 'dictionary', 'New Year']) {
      expect(reply.toLowerCase()).not.toContain(leak.toLowerCase());
    }
  });

  it('keeps the prediction guard', () => {
    const reply = composeFallbackReply({
      question: 'Will I meet someone this year?',
      speculative: true,
      ...READING,
    });

    expect(reply).toMatch(/not a forecast/i);
  });

  it('still handles a named symbol', () => {
    const reply = composeFallbackReply({
      question: 'What about the snake?',
      speculative: false,
      standOut: [],
      perspective: null,
      symbol: { name: 'snake', themes: ['transformation', 'hidden knowledge'] },
    });

    expect(reply).toMatch(/snake/);
    expect(reply).toMatch(/transformation/);
    assertSubstantive(reply);
  });

  it('falls back to a true general line when the reading gave nothing', () => {
    const reply = composeFallbackReply({
      question: 'So continue pls',
      speculative: false,
      standOut: [],
      perspective: null,
    });

    assertSubstantive(reply);
    expect(words(reply)).toBeGreaterThan(10);
  });
});
