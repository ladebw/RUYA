import { describe, expect, it } from 'vitest';

import {
  FOLLOWUP_MAX_OUTPUT_TOKENS,
  FOLLOWUP_SYSTEM_PROMPT,
  buildFollowUpMessages,
  selectFollowUpPassages,
} from '@/services/reading/chat-prompt';
import type { RetrievedPassage } from '@/services/rag/retrieval';

function passage(overrides: Partial<RetrievedPassage> & { score: number }): RetrievedPassage {
  const { score, ...rest } = overrides;
  return {
    chunkId: 'c1',
    documentId: 'd1',
    title: 'A Dream Dictionary',
    author: 'An Author',
    tradition: 'WESTERN' as RetrievedPassage['tradition'],
    content: 'Nets. To dream of nets... Nettles. New Year. Niece.',
    page: null,
    chapter: null,
    section: null,
    source: null,
    language: 'en',
    categories: [],
    hasEmbedding: false,
    score,
    vectorScore: 0,
    lexicalScore: 0,
    symbolOverlap: 0,
    categoryAffinity: 0,
    locationBoost: 0,
    matchedSymbols: [],
    ...rest,
  };
}

/**
 * The follow-up reply is a conversation turn, not an article.
 *
 * These pin the behaviour that broke: a question naming nothing the pipeline
 * recognised used to result in retrieved dictionary text being handed straight
 * to the reader.
 */
describe('follow-up replies stay conversational', () => {
  it('tells the model the target length in words', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/25 to 70 words/);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/one to three short sentences/i);
  });

  it('tells the model to deepen the reading rather than interview', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/deepen the reading, not to interview/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/Keep reading\. Do not ask them what they meant/i);
  });

  it('names the phrases that mean "carry on"', () => {
    for (const phrase of ['continue', 'go deeper', 'tell me more', 'what else']) {
      expect(FOLLOWUP_SYSTEM_PROMPT).toContain(phrase);
    }
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/I want to know more about myself/i);
  });

  it('forbids answering with only a question', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/Never answer with only a question/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/Never say you need more information/i);
  });

  it('requires an interpretation before any question', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/Give an interpretation first/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(
      /only when the answer would materially change what you say next/i,
    );
  });

  it('forbids the stock interview questions as a main response', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/to say what it meant to them/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/to describe how it felt/i);
  });

  it('requires the reply to be specific to this reading', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/Be specific to this reading/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/could belong to any dream/i);
  });

  it('forbids printing retrieved material', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/never print, quote, list, summarise or paraphrase/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/supporting evidence, not text to hand over/i);
  });

  it('forbids introducing symbols the reader did not raise', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/did not raise/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/it does not exist for this reply/i);
  });

  it('forbids re-summarising the reading and answering unasked questions', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/never repeat or summarise the whole reading/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/questions the reader has not asked/i);
  });

  it('bans headings and lists for ordinary replies', () => {
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/no headings, no bullet lists/i);
    expect(FOLLOWUP_SYSTEM_PROMPT).toMatch(/never produce an essay/i);
  });

  it('keeps its own small output budget, separate from a full reading', () => {
    expect(FOLLOWUP_MAX_OUTPUT_TOKENS).toBeGreaterThanOrEqual(150);
    // A 20–60 word answer is well under this, so it never truncates one, while
    // still being far below the 2400-token budget a full reading uses.
    expect(FOLLOWUP_MAX_OUTPUT_TOKENS).toBeLessThanOrEqual(400);
  });
});

describe('follow-up prompt assembly', () => {
  const messages = buildFollowUpMessages({
    question: 'About 2 am I wake up dunno',
    readingText: 'I dreamed about the night and the sea.',
    readingTitle: 'Night',
    readingSummary: 'A reading about night.',
    readingOverall: 'The night is where this dream puts its weight.',
    passages: [passage({ score: 0.9 })],
    speculative: false,
  });

  it('leads with the reader’s own message', () => {
    const user = messages.find((message) => message.role === 'user');
    expect(user?.content.indexOf('About 2 am I wake up dunno')).toBeLessThan(
      user?.content.indexOf('THE READING YOU ALREADY GAVE THEM') ?? 0,
    );
  });

  it('labels background as evidence that may be irrelevant and must not be printed', () => {
    const user = messages.find((message) => message.role === 'user');
    expect(user?.content).toMatch(/may be completely irrelevant/i);
    expect(user?.content).toMatch(/never print, quote, list or paraphrase/i);
    expect(user?.content).toMatch(/never introduce a symbol from it/i);
  });

  it('never calls the background passages, sources or references', () => {
    const user = messages.find((message) => message.role === 'user');
    expect(user?.content).not.toMatch(/passages|sources|references|corpus|retriev/i);
  });
});

describe('passage selection drops the tail', () => {
  it('keeps only passages in the same league as the best match', () => {
    const kept = selectFollowUpPassages(
      [
        passage({ chunkId: 'a', score: 0.9 }),
        passage({ chunkId: 'b', score: 0.7 }),
        // Matched only on an ordinary word.
        passage({ chunkId: 'c', score: 0.08 }),
        passage({ chunkId: 'd', score: 0.02 }),
      ],
      3,
    );

    expect(kept.map((entry) => entry.chunkId)).toEqual(['a', 'b']);
  });

  it('never returns more than the requested number', () => {
    const kept = selectFollowUpPassages(
      [0.9, 0.85, 0.8, 0.78, 0.75].map((score, index) =>
        passage({ chunkId: `c${index}`, score }),
      ),
      3,
    );
    expect(kept).toHaveLength(3);
  });

  it('returns nothing when there is nothing to return', () => {
    expect(selectFollowUpPassages([], 3)).toEqual([]);
  });

  it('degrades safely when scores are all zero', () => {
    const kept = selectFollowUpPassages(
      [passage({ chunkId: 'a', score: 0 }), passage({ chunkId: 'b', score: 0 })],
      3,
    );
    expect(kept).toHaveLength(2);
  });
});
