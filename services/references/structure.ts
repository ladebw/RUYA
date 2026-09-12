import { estimateTokens, extractKeywords } from '@/services/rag/chunking';

/**
 * Structure-aware chunking.
 *
 * Splitting every N characters is cheap and wrong: it cuts mid-argument, mixes
 * two chapters into one passage, and leaves the citation field blank. This
 * module first recovers the book's own structure — chapters, then sections —
 * and only then packs paragraphs into chunks, never across a section boundary.
 * That is what lets every chunk carry a real chapter and section into a
 * citation.
 *
 * Two shapes dominate this corpus and both are handled:
 *
 *  - **Prose** (Freud, Yeats): CHAPTER/PART headings, and shorter section
 *    headings inside them.
 *  - **Dictionaries** (Miller, the dream books): a long run of short entry
 *    headings — "Teeth", "Snake", "Wedding" — each followed by its gloss. Here
 *    the entry word is the section, which is exactly the unit a reader wants
 *    cited.
 */

export interface DetectedSection {
  title: string | null;
  paragraphs: string[];
}

export interface DetectedChapter {
  title: string | null;
  sections: DetectedSection[];
}

export type StructureStrategy = 'chapters-and-sections' | 'dictionary-entries' | 'flat';

export interface StructuredDocument {
  chapters: DetectedChapter[];
  strategy: StructureStrategy;
  chapterCount: number;
  sectionCount: number;
}

export interface ChunkingOptions {
  /** Preferred chunk size. 700 tokens sits inside the 500–1000 target band. */
  targetTokens?: number;
  maxTokens?: number;
  /** Chunks below this are merged forward rather than emitted alone. */
  minTokens?: number;
  /** Context carried into the next chunk, in tokens. */
  overlapTokens?: number;
  keywordsPerChunk?: number;
}

export interface CorpusChunk {
  ordinal: number;
  content: string;
  tokenCount: number;
  chapter: string | null;
  section: string | null;
  keywords: string[];
}

const CHAPTER_HEADING =
  /^(?:chapter|book|part|canto|volume|act|scene|letter|epistle|section)\b[\s.:IVXLCDM\d]*$/i;

/**
 * "CHAPTER IX. The Dream Work", "PART II Delusion and Dream", "Book One".
 *
 * The spelled-out-number alternative is an explicit list rather than `[a-z]+`.
 * With `[a-z]+` an ordinary sentence beginning "Book means victory over an
 * enemy." matched, because "means" looked like a chapter number — and that
 * sentence then became a citation's chapter.
 */
const NUMBER_WORDS =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth';

const CHAPTER_HEADING_WITH_TITLE = new RegExp(
  `^(?:chapter|book|part|canto|volume|letter|epistle)\\s+(?:[IVXLCDM\\d]+|${NUMBER_WORDS})\\b[.:\\s]*(.{0,70})$`,
  'i',
);

/** Alphabetical dividers in a dictionary: a lone "A", "B.", "C". */
const ALPHABET_DIVIDER = /^[A-Z][.]?$/;

/**
 * "VI THE DREAM-WORK", "12. Signs and omens".
 *
 * Clause punctuation is excluded so numbered *list items* are not mistaken for
 * headings. A fortune-telling manual's numbered list of superstitions produced
 * citations whose section read "44. The superstition has become almost
 * universal, that the ticking of a – 45. If a knife ...".
 */
const NUMBERED_HEADING = /^(?:\d{1,3}|[IVXLCDM]{1,7})[.)]?\s+[A-Z][^.,;:]{2,60}$/;

function isBlank(line: string): boolean {
  return line.trim().length === 0;
}

/**
 * A dictionary entry heading: short, capitalised, no terminal punctuation, and
 * followed by a longer gloss. Both halves of that test matter — "Teeth" alone
 * is a heading, "Teeth are a nuisance." is not.
 */
function looksLikeEntryHeading(line: string, next: string | undefined): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 2 || trimmed.length > 40) return false;
  if (/[.!?,;:]$/.test(trimmed) && !/^[A-Z][a-z]*\.$/.test(trimmed)) return false;
  if ((trimmed.match(/[\p{L}\p{N}']+/gu) ?? []).length > 4) return false;
  if (!/^["'“(\[]?[A-Z]/.test(trimmed)) return false;
  // The gloss must actually follow.
  return next !== undefined && next.trim().length >= 50;
}

export interface StructureOptions {
  /**
   * Dictionary entries are grouped until roughly this many characters have
   * accumulated, so a chunk lands in the target token band instead of being one
   * two-sentence gloss. 2800 characters is about 700 tokens.
   */
  groupTargetChars?: number;
}

/** Decide which shape the document has before splitting it. */
export function detectStructure(text: string, options: StructureOptions = {}): StructuredDocument {
  const lines = text.split('\n');
  const nonEmpty = lines.filter((line) => !isBlank(line));

  let entryHeadings = 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (isBlank(lines[index] ?? '')) continue;
    let next: string | undefined;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (!isBlank(lines[cursor] ?? '')) {
        next = lines[cursor];
        break;
      }
    }
    if (looksLikeEntryHeading(lines[index] ?? '', next)) entryHeadings += 1;
  }

  let chapterHeadings = 0;
  for (const line of nonEmpty) {
    const trimmed = line.trim();
    if (CHAPTER_HEADING.test(trimmed) || CHAPTER_HEADING_WITH_TITLE.test(trimmed)) {
      chapterHeadings += 1;
    }
  }

  const entryRatio = entryHeadings / Math.max(1, nonEmpty.length);
  const strategy: StructureStrategy =
    entryHeadings >= 60 && entryRatio >= 0.02
      ? 'dictionary-entries'
      : chapterHeadings >= 3
        ? 'chapters-and-sections'
        : 'flat';

  if (strategy === 'dictionary-entries') {
    return buildDictionaryStructure(lines, options.groupTargetChars ?? 2800);
  }
  return buildProseStructure(text, strategy);
}

/**
 * Split prose on chapter and section headings, carrying paragraphs forward.
 *
 * Paragraphs are used rather than lines so a heading is never mistaken for a
 * line of the text it introduces.
 */
/**
 * Front matter that looks like a heading — all caps, on its own line, short —
 * but names the printer rather than a division of the book. Recording it as a
 * section put "COPYRIGHT, 1902, BY" into a citation.
 */
const FRONT_MATTER =
  /^(?:copyright|all rights reserved|printed|published|entered according|by the same author|price)\b/i;

/**
 * Classify a single raw line as a chapter heading, a section heading, or prose.
 *
 * This runs on raw lines, *before* paragraphs are collapsed. Collapsing first
 * destroys the line structure the headings live in — a markdown heading would
 * swallow the paragraph beneath it and be recorded as the chapter title.
 */
function classifyHeading(
  line: string,
  isStandaloneParagraph: boolean,
): { level: 1 | 2; title: string } | null {
  const trimmed = line.trim();
  if (trimmed.length === 0 || trimmed.length > 90) return null;
  // A run of punctuation ("* * * * *", "----") is a separator, not a heading.
  if (!/[\p{L}\p{N}]/u.test(trimmed)) return null;
  if (FRONT_MATTER.test(trimmed)) return null;

  // Markdown headings are explicit, so they never need to stand alone. RUYA's
  // own curated pack uses them.
  const markdown = /^(#{1,3})[ \t]+([^\n]+?)[ \t]*$/.exec(trimmed);
  if (markdown) {
    return {
      level: (markdown[1]?.length ?? 1) === 1 ? 1 : 2,
      title: (markdown[2] ?? '').trim(),
    };
  }

  // Everything else must occupy its own paragraph, so a short all-caps line
  // inside a paragraph is not mistaken for a heading.
  if (!isStandaloneParagraph) return null;

  // Headings are capitalised. Without this, a lowercase line that merely
  // contains a keyword — "letter." — matched the chapter pattern.
  const startsUpper = /^[A-Z]/.test(trimmed);
  if (
    startsUpper &&
    (CHAPTER_HEADING.test(trimmed) || CHAPTER_HEADING_WITH_TITLE.test(trimmed))
  ) {
    return { level: 1, title: trimmed };
  }

  const isShort = !/[.!?]$/.test(trimmed);
  const words = trimmed.match(/[\p{L}']+/gu) ?? [];

  /*
   * A heading is a label, not a sentence.
   *
   * The numbered form is capped tighter than the all-caps form because numbered
   * *verse* is common in these books: "6. Some natures change on the change of
   * name" is a line of a fortune-telling poem, not a heading, and treating each
   * line as one produced a citation whose section ran to a hundred lines of
   * merged verse titles.
   */
  const isNumberedHeading = NUMBERED_HEADING.test(trimmed) && words.length <= 7;
  const isAllCapsHeading =
    trimmed === trimmed.toUpperCase() && words.length >= 1 && words.length <= 8 && trimmed.length >= 4;

  if (isShort && (isNumberedHeading || isAllCapsHeading)) {
    return { level: 2, title: trimmed };
  }

  return null;
}

/**
 * Split prose on chapter and section headings.
 *
 * Headings are found line by line; content is buffered and only then split into
 * paragraphs, so a section's paragraphs are exactly the blank-line-separated
 * blocks the book itself uses.
 */
function buildProseStructure(text: string, strategy: StructureStrategy): StructuredDocument {
  const lines = text.split('\n');
  const chapters: DetectedChapter[] = [];
  let chapter: DetectedChapter = { title: null, sections: [] };
  let section: DetectedSection = { title: null, paragraphs: [] };
  let buffer: string[] = [];

  const flushParagraphs = (): void => {
    for (const raw of buffer.join('\n').split(/\n\s*\n/u)) {
      const paragraph = raw.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
      if (paragraph.length > 0) section.paragraphs.push(paragraph);
    }
    buffer = [];
  };

  const pushSection = (): void => {
    flushParagraphs();
    if (section.paragraphs.length > 0 || section.title !== null) {
      chapter.sections.push(section);
    }
    section = { title: null, paragraphs: [] };
  };
  const pushChapter = (): void => {
    pushSection();
    if (chapter.sections.length > 0 || chapter.title !== null) chapters.push(chapter);
    chapter = { title: null, sections: [] };
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const previousBlank = index === 0 || (lines[index - 1] ?? '').trim().length === 0;
    const nextBlank = index === lines.length - 1 || (lines[index + 1] ?? '').trim().length === 0;

    const heading = classifyHeading(line, previousBlank || nextBlank);
    if (heading) {
      if (heading.level === 1) {
        pushChapter();
        chapter.title = heading.title;
      } else {
        pushSection();
        section.title = heading.title;
      }
      continue;
    }

    buffer.push(line);
  }

  pushChapter();

  const sectionCount = chapters.reduce((sum, entry) => sum + entry.sections.length, 0);
  return { chapters, strategy, chapterCount: chapters.length, sectionCount };
}

/**
 * Split a dictionary on its entry headings.
 *
 * Entries are *grouped* rather than emitted one apiece. A single gloss such as
 * "Teeth — To dream of teeth..." is a couple of hundred tokens, and indexing
 * thousands of those would leave every chunk below the retrieval target and
 * dilute the vector space. Grouping keeps the size in the target band while the
 * section title records the span of entries the chunk covers, so the citation
 * still says exactly where the passage came from ("Teeth – Terror").
 *
 * Letter dividers ("A", "B") are the chapters the book itself uses.
 */
function buildDictionaryStructure(lines: string[], groupTargetChars: number): StructuredDocument {
  const chapters: DetectedChapter[] = [];
  let chapter: DetectedChapter = { title: null, sections: [] };
  let section: DetectedSection = { title: null, paragraphs: [] };
  let buffer: string[] = [];
  let groupEntries: string[] = [];
  let groupChars = 0;

  const flushBuffer = (): void => {
    if (buffer.length === 0) return;
    const joined = buffer.join(' ').replace(/\s+/g, ' ').trim();
    if (joined.length > 0) {
      section.paragraphs.push(joined);
      groupChars += joined.length;
    }
    buffer = [];
  };

  const closeGroup = (): void => {
    flushBuffer();
    if (section.paragraphs.length === 0 && groupEntries.length === 0) return;

    const first = groupEntries[0];
    const last = groupEntries[groupEntries.length - 1];
    section.title =
      groupEntries.length === 0 || first === undefined
        ? null
        : groupEntries.length === 1 || first === last
          ? tidyLabel(first)
          : `${tidyLabel(first)} – ${tidyLabel(last ?? first)}`;

    chapter.sections.push(section);
    section = { title: null, paragraphs: [] };
    groupEntries = [];
    groupChars = 0;
  };

  const closeChapter = (): void => {
    closeGroup();
    if (chapter.sections.length > 0 || chapter.title !== null) chapters.push(chapter);
    chapter = { title: null, sections: [] };
  };

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index] ?? '';
    if (isBlank(raw)) {
      flushBuffer();
      continue;
    }

    const trimmed = raw.trim();

    if (ALPHABET_DIVIDER.test(trimmed)) {
      closeChapter();
      chapter.title = trimmed;
      continue;
    }

    let next: string | undefined;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (!isBlank(lines[cursor] ?? '')) {
        next = lines[cursor];
        break;
      }
    }

    if (looksLikeEntryHeading(trimmed, next)) {
      flushBuffer();
      // Start a new group once the current one is a useful size.
      if (groupChars >= groupTargetChars && section.paragraphs.length > 0) closeGroup();
      groupEntries.push(trimmed);
      groupChars += trimmed.length;
      continue;
    }

    buffer.push(trimmed);
  }

  closeChapter();

  const sectionCount = chapters.reduce((sum, entry) => sum + entry.sections.length, 0);
  return { chapters, strategy: 'dictionary-entries', chapterCount: chapters.length, sectionCount };
}

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?؟…])\s+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

/**
 * Pack a section's paragraphs into chunks.
 *
 * Chunks are bounded on both sides: at least `minTokens` so a two-sentence
 * fragment is not indexed as if it were a passage, and at most `maxTokens` so a
 * single chunk cannot dominate the prompt budget.
 */
function chunkSection(
  chapterTitle: string | null,
  section: DetectedSection,
  options: Required<ChunkingOptions>,
  sink: (chunk: Omit<CorpusChunk, 'ordinal'>) => void,
): void {
  const { targetTokens, maxTokens, overlapTokens, keywordsPerChunk } = options;
  const targetChars = targetTokens * 4;
  const maxChars = maxTokens * 4;
  // `minTokens` is enforced by mergeFragments, not here.
  const overlapChars = overlapTokens * 4;

  let buffer = '';

  const emit = (): void => {
    const content = buffer.trim();
    if (content.length === 0) return;
    sink({
      content,
      tokenCount: estimateTokens(content),
      chapter: chapterTitle,
      section: section.title,
      keywords: extractKeywords(content, keywordsPerChunk),
    });
    buffer = overlapChars > 0 ? content.slice(-overlapChars) : '';
  };

  for (const paragraph of section.paragraphs) {
    if (paragraph.length > maxChars) {
      if (buffer.trim().length > 0) emit();
      let current = '';
      for (const sentence of splitSentences(paragraph)) {
        if (current.length + sentence.length + 1 > targetChars && current.length > 0) {
          buffer = current;
          emit();
          current = buffer;
        }
        current = current.length === 0 ? sentence : `${current} ${sentence}`;
      }
      buffer = current;
      emit();
      continue;
    }

    if (buffer.length + paragraph.length + 2 > targetChars && buffer.trim().length > 0) {
      emit();
    }

    buffer = buffer.length === 0 ? paragraph : `${buffer}\n\n${paragraph}`;
  }

  if (buffer.trim().length > 0) emit();
}

/**
 * Fold fragments together so no chunk is too small to retrieve usefully.
 *
 * A section holding a single short entry otherwise becomes a chunk of a few
 * dozen tokens, which scores misleadingly well on keyword overlap while
 * carrying too little context to interpret. Fragments merge into the previous
 * chunk of the same chapter, and because the loop tests `previous` as well as
 * the current chunk, a small chunk at the very start is absorbed by the one
 * after it.
 *
 * When a merge crosses a section boundary the label becomes a span
 * ("Teeth – Terror") rather than silently claiming the text came from a single
 * entry, so the citation stays honest.
 */
function mergeFragments(
  chunks: Array<Omit<CorpusChunk, 'ordinal'>>,
  options: Required<ChunkingOptions>,
): Array<Omit<CorpusChunk, 'ordinal'>> {
  const merged: Array<Omit<CorpusChunk, 'ordinal'>> = [];

  for (const chunk of chunks) {
    const previous = merged[merged.length - 1];

    const canMerge =
      previous !== undefined &&
      previous.chapter === chunk.chapter &&
      (previous.tokenCount < options.minTokens || chunk.tokenCount < options.minTokens) &&
      previous.tokenCount + chunk.tokenCount <= options.maxTokens * 1.6;

    if (!canMerge || previous === undefined) {
      merged.push(chunk);
      continue;
    }

    const content = `${previous.content}\n\n${chunk.content}`;
    merged[merged.length - 1] = {
      ...previous,
      content,
      tokenCount: estimateTokens(content),
      keywords: extractKeywords(content, options.keywordsPerChunk),
      section: mergeSectionLabel(previous.section, chunk.section),
    };
  }

  return merged;
}

/** `"Teeth" + "Terror"` becomes `"Teeth – Terror"`; identical labels collapse. */
function mergeSectionLabel(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b || a === b) return a;
  return `${tidyLabel(a)} – ${tidyLabel(b)}`;
}

/** Dictionary entries are printed as "Carrot." — the stop is not part of the name. */
function tidyLabel(value: string): string {
  return value.trim().replace(/[.,;:]+$/, '');
}

/**
 * Chunk a detected structure.
 */
export function chunkStructuredDocument(
  document: StructuredDocument,
  options: ChunkingOptions = {},
): CorpusChunk[] {
  const resolved: Required<ChunkingOptions> = {
    targetTokens: options.targetTokens ?? 700,
    maxTokens: options.maxTokens ?? 1000,
    minTokens: options.minTokens ?? 200,
    overlapTokens: options.overlapTokens ?? 110,
    keywordsPerChunk: options.keywordsPerChunk ?? 32,
  };

  const raw: Array<Omit<CorpusChunk, 'ordinal'>> = [];

  for (const chapter of document.chapters) {
    for (const section of chapter.sections) {
      chunkSection(chapter.title, section, resolved, (chunk) => raw.push(chunk));
    }
  }

  return mergeFragments(raw, resolved)
    .filter((chunk) => chunk.content.length > 60)
    .map((chunk, ordinal) => ({ ...chunk, ordinal }));
}
