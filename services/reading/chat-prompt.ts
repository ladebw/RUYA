import type { AIMessage } from '@/services/ai/types';
import type { RetrievedPassage } from '@/services/rag/retrieval';

/**
 * Prompt and selection logic for the conversation that follows a reading.
 *
 * Kept apart from `chat.ts` so the reply-shaping rules can be tested directly,
 * without a database or a provider. These are the rules that decide how long a
 * follow-up answer is and how much retrieved material is allowed anywhere near
 * it, which is exactly what went wrong before: a question naming nothing the
 * pipeline recognised ended up answered with raw dictionary text.
 */

export const FOLLOWUP_SYSTEM_PROMPT = `You are RUYA, continuing a conversation about a reading you have already given. The reader is asking one follow-up.

LENGTH — THIS IS THE POINT OF THE REPLY
- Default to one or two short sentences: about 20 to 60 words. That is the whole answer.
- Only go longer when the reader explicitly asks for more ("tell me more", "explain that", "why"), and even then stay under about 130 words.
- Never produce an essay. A reply should fit on one screen of a phone.
- Answer, then stop. Leave room for the reader to say something back.

HOW YOU ANSWER
- Answer the reader's latest message directly, in the first sentence. No preamble.
- Speak to the reader directly, in the second person.
- Warm, calm and plain. The same voice as the reading.
- Plain prose. No headings, no bullet lists, no bold, no markdown.
- Do not answer questions the reader has not asked.

WHAT THE BACKGROUND IS FOR
- Anything supplied to you as private background is supporting evidence, not text to hand over. Absorb it and answer in your own words.
- Never print, quote, list, summarise or paraphrase reference entries, dictionary entries, book excerpts or search results.
- Never mention a symbol, image, animal, object or theme the reader did not raise, just because it appeared in the background. If it is not relevant to their message, it does not exist for this reply.
- Never repeat or summarise the whole reading back to them.
- If the background has nothing useful for this question, ignore it and answer from the reading and the reader's own words.

WHEN THE MESSAGE IS UNCLEAR
- If the referent is clear from the reading, use it and answer.
- If it genuinely is not, ask one short clarifying question and stop.

VOICE
- Never mention where an idea came from. No books, authors, traditions, sources, research, and never hint that anything was consulted.
- Never compare schools of thought. You are one reader, not a panel.
- Never mention being a model, an AI or a system.
- Use at most one em-dash in a reply, and prefer ordinary punctuation.

WHAT YOU MUST NEVER DO
- Never predict. Not death, illness, accidents, pregnancy, infidelity, money, or anyone's actions.
- Never state a supernatural or divinatory claim as fact.
- Never say that anyone is cheating, dying, cursed or ill.
- Never present the reading as objective fact. Symbolic readings are interpretations for reflection, not established facts.`;

/**
 * The backstop, not the control.
 *
 * The prompt asks for 20–60 words and permits up to ~130 when the reader asks
 * for more; this ceiling sits well above that so a reply is never cut mid
 * sentence, while still preventing an essay if the instruction is ignored. It
 * is deliberately separate from the full reading's budget, which is much larger
 * and must not be reduced.
 */
export const FOLLOWUP_MAX_OUTPUT_TOKENS = 260;

/**
 * How many passages are offered as background for a follow-up.
 *
 * Fewer than a full reading: a follow-up is about one detail, and extra
 * passages only give the model more irrelevant material to be drawn to.
 */
export const FOLLOWUP_PASSAGE_COUNT = 3;

/** Characters of background handed to the model, so it cannot dominate. */
export const FOLLOWUP_BACKGROUND_CHARS = 2_400;

export interface BuildFollowUpInput {
  question: string;
  readingText: string;
  readingTitle: string;
  readingSummary: string;
  readingOverall: string;
  passages: readonly RetrievedPassage[];
  speculative: boolean;
}

/**
 * Keep only passages in the same league as the best match.
 *
 * A relative floor rather than an absolute one: ranking blends several signals
 * whose scale shifts with the corpus, so the useful cut is "much worse than the
 * best hit" rather than a fixed number. Without it the tail of a result set —
 * passages matching only on an ordinary word — is handed to the model, which is
 * how unrelated dictionary entries reach an answer.
 */
export function selectFollowUpPassages(
  passages: readonly RetrievedPassage[],
  limit: number,
): RetrievedPassage[] {
  if (passages.length === 0) return [];

  const best = passages.reduce((max, passage) => Math.max(max, passage.score), 0);
  if (!Number.isFinite(best) || best <= 0) return passages.slice(0, limit);

  return passages.filter((passage) => passage.score >= best * 0.35).slice(0, limit);
}

export function buildFollowUpMessages(input: BuildFollowUpInput): AIMessage[] {
  const background = input.passages
    .map((passage) => passage.content)
    .filter((content) => content.trim().length > 0)
    .join('\n\n')
    .slice(0, FOLLOWUP_BACKGROUND_CHARS);

  /*
   * The reader's message leads. Leading with the reading used to make the model
   * treat the follow-up as a request to re-discuss the whole dream, which is
   * where the multi-paragraph answers came from.
   */
  const parts = [`THE READER'S MESSAGE`, input.question, ''];

  parts.push(
    `THE READING YOU ALREADY GAVE THEM`,
    input.readingTitle ? `Title: ${input.readingTitle}` : '',
    input.readingOverall ? input.readingOverall : input.readingSummary,
    '',
    `THE WRITING IT CAME FROM`,
    '"""',
    input.readingText.slice(0, 2000),
    '"""',
  );

  if (input.speculative) {
    parts.push(
      '',
      'This asks for something that cannot be known. Say plainly and briefly that a reading is not a forecast, then offer what the images can usefully show instead. Two sentences is enough.',
    );
  }

  if (background.length > 0) {
    parts.push(
      '',
      'PRIVATE BACKGROUND (supporting evidence only. It may be completely irrelevant to this particular message — if it is, ignore it entirely. Never print, quote, list or paraphrase any of it, never name it, and never introduce a symbol from it that the reader did not mention.):',
      background,
    );
  }

  return [
    { role: 'system', content: FOLLOWUP_SYSTEM_PROMPT },
    { role: 'user', content: parts.filter((part) => part !== '').join('\n') },
  ];
}

/** A clock time the reader mentioned, so a reply can meet them on it. */
export function mentionedTime(question: string): string | null {
  const match = question.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i);
  if (!match) return null;
  const hour = match[1];
  const minutes = match[2];
  const meridiem = (match[3] ?? '').replace(/\./g, '').toLowerCase();
  return `${hour}${minutes ? `:${minutes}` : ''} ${meridiem.toUpperCase()}`;
}

/** "a", "a and b", "a, b and c". */
export function joinWithAnd(items: readonly string[]): string {
  const list = items.map((item) => item.trim()).filter((item) => item.length > 0);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}
