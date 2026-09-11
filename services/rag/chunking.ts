export interface TextChunk {
  content: string;
  tokenCount: number;
  section: string | null;
  chapter: string | null;
  keywords: string[];
}

const SENTENCE_SPLIT = /(?<=[.!?؟…])\s+/u;

/** Rough token estimate — good enough for sizing and admin display. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(SENTENCE_SPLIT)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

const KEYWORD_PATTERN = /[\p{L}\p{N}]{4,}/gu;

const KEYWORD_STOPWORDS = new Set([
  'that', 'this', 'these', 'those', 'with', 'from', 'have', 'has', 'had', 'their', 'there',
  'which', 'would', 'could', 'should', 'about', 'because', 'while', 'where', 'when', 'what',
  'into', 'than', 'then', 'they', 'them', 'been', 'being', 'were', 'also', 'more', 'most',
  'some', 'such', 'only', 'other', 'over', 'very', 'each', 'does', 'done', 'same', 'many',
]);

/** Extracts candidate keywords used for candidate generation during retrieval. */
export function extractKeywords(text: string, limit = 24): string[] {
  const counts = new Map<string, number>();
  const matches = text.toLowerCase().match(KEYWORD_PATTERN) ?? [];

  for (const word of matches) {
    if (KEYWORD_STOPWORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

export interface ChunkOptions {
  /** Target characters per chunk. */
  targetChars?: number;
  /** Characters of overlap carried into the next chunk. */
  overlapChars?: number;
  chapter?: string | null;
  section?: string | null;
}

/**
 * Split a document into retrieval-sized passages.
 *
 * Paragraphs are preserved where possible and sentences are only split when a
 * paragraph exceeds the target, so a chunk rarely ends mid-thought.
 */
export function chunkText(text: string, options: ChunkOptions = {}): TextChunk[] {
  const targetChars = options.targetChars ?? 900;
  const overlapChars = options.overlapChars ?? 120;

  const paragraphs = text
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 0);

  const chunks: TextChunk[] = [];
  let buffer = '';

  const flush = (): void => {
    const content = buffer.trim();
    if (content.length === 0) return;
    chunks.push({
      content,
      tokenCount: estimateTokens(content),
      chapter: options.chapter ?? null,
      section: options.section ?? null,
      keywords: extractKeywords(content),
    });

    // Carry a little context forward so a passage split across a boundary is
    // still retrievable from either side.
    buffer = overlapChars > 0 ? content.slice(-overlapChars) : '';
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length >= targetChars) {
      if (buffer.trim().length > 0) flush();

      let current = '';
      for (const sentence of splitSentences(paragraph)) {
        if (current.length + sentence.length + 1 > targetChars && current.length > 0) {
          buffer = current;
          flush();
          current = buffer;
        }
        current = current.length === 0 ? sentence : `${current} ${sentence}`;
      }
      buffer = current;
      flush();
      continue;
    }

    if (buffer.length + paragraph.length + 2 > targetChars && buffer.trim().length > 0) {
      flush();
    }

    buffer = buffer.length === 0 ? paragraph : `${buffer}\n\n${paragraph}`;
  }

  if (buffer.trim().length > 0) flush();

  // Remove the trailing overlap-only chunk if one was produced.
  return chunks.filter((chunk) => chunk.content.length > 40);
}
