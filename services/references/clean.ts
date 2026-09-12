/**
 * Text cleaning for reference ingestion.
 *
 * The rule this module follows is: remove what the *distribution* added, and
 * nothing else. No rewriting, no modernising, no summarising. Where a decision
 * is genuinely ambiguous the text is left alone, because a corpus that is
 * slightly noisy is far more useful than one that has quietly lost sentences.
 *
 * Line structure is deliberately preserved rather than reflowed. Reflowing
 * wrapped prose would also destroy the line breaks in the verse these books
 * contain, and the chunker normalises intra-paragraph whitespace at chunk time
 * anyway.
 */

export interface CleanStats {
  pageNumberLines: number;
  /** Words rejoined across a line-break hyphen. */
  hyphenJoins: number;
  /** Rejoins where the hyphen was kept because it looked like a real compound. */
  hyphenCompounds: number;
  repeatedHeaderLines: number;
  /** Examples of removed running heads, so the decision is auditable. */
  repeatedHeaderSamples: string[];
  spacedOutLetterLines: number;
  blankRunsCollapsed: number;
  controlCharsRemoved: number;
}

export interface CleanResult {
  text: string;
  stats: CleanStats;
}

const WORD = /[\p{L}\p{N}]+/gu;

/**
 * Words including internal hyphens.
 *
 * The plain word pattern strips hyphens, so "well-known" only ever appeared as
 * "well" and "known" and the compound test in `rejoinHyphenatedLines` could
 * never fire — every wrapped compound was silently joined into "wellknown".
 */
const WORD_OR_COMPOUND = /\p{L}[\p{L}\p{N}]*(?:-[\p{L}\p{N}]+)*/gu;

function emptyStats(): CleanStats {
  return {
    pageNumberLines: 0,
    hyphenJoins: 0,
    hyphenCompounds: 0,
    repeatedHeaderLines: 0,
    repeatedHeaderSamples: [],
    spacedOutLetterLines: 0,
    blankRunsCollapsed: 0,
    controlCharsRemoved: 0,
  };
}

/** Normalise line endings and remove characters that are not text. */
function normaliseCharacters(input: string): { text: string; removed: number } {
  let removed = 0;

  // Everything downstream assumes \n.
  let text = input.replace(/\r\n?/g, '\n');

  // Control characters other than newline and tab. These come from bad
  // conversions and act as noise in embeddings.
  text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, () => {
    removed += 1;
    return '';
  });

  // Exotic spaces become ordinary spaces so tokenisation is consistent.
  text = text.replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ');

  // Soft hyphens are invisible and would otherwise split a word in the index.
  text = text.replace(/\u00AD/g, '');

  return { text, removed };
}

/**
 * Decide how to rejoin a word broken across a line break.
 *
 * "interpreta-\ntion" must become "interpretation", but "well-\nknown" must stay
 * "well-known". Guessing from the hyphen alone gets one of those wrong every
 * time, so the decision is made from evidence: if the joined form already
 * appears unhyphenated elsewhere in the book, the break was a line wrap.
 */
function rejoinHyphenatedLines(
  lines: string[],
  standaloneWords: Set<string>,
  stats: CleanStats,
): string[] {
  const output: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const next = lines[index + 1];

    // A break looks like: lowercase letter, hyphen, end of line, then the rest
    // of the word starting lowercase on the next line.
    const broken = /(\p{Ll})-$/u.test(line);
    const continues = next !== undefined && /^\p{Ll}/u.test(next);

    if (broken && continues) {
      const head = line.slice(0, -1); // the line without its trailing hyphen
      const nextLine = next ?? '';

      /*
       * The decision is about the two fragments the hyphen joins — the last
       * word of this line and the first word of the next — not about the whole
       * line. Using the whole line made every candidate look unique, so the
       * compound test could never match.
       */
      const lastWord = /\p{L}+$/u.exec(head)?.[0] ?? '';
      const tailFirst = /^\p{L}+/u.exec(nextLine)?.[0] ?? '';
      const joined = `${lastWord}${tailFirst}`.toLowerCase();
      const hyphenated = `${lastWord}-${tailFirst}`.toLowerCase();

      if (standaloneWords.has(joined) || !standaloneWords.has(hyphenated)) {
        // Evidence of a line-wrap split, or no evidence either way — and a word
        // broken across a line is much the commoner case.
        stats.hyphenJoins += 1;
        output.push(`${head}${nextLine}`);
      } else {
        // The hyphenated form is the one that appears elsewhere in the book.
        stats.hyphenCompounds += 1;
        output.push(`${head}-${nextLine}`);
      }

      index += 1;
      continue;
    }

    output.push(line);
  }

  return output;
}

/**
 * Remove running heads and feet.
 *
 * A repeated short line is only treated as furniture when it also *spans* the
 * document. A phrase that recurs inside one chapter is the book's own language
 * and must survive; a header recurs from the first signature to the last.
 */
function removeRunningHeaders(
  lines: string[],
  stats: CleanStats,
): string[] {
  const occurrences = new Map<string, number[]>();

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.length < 10 || trimmed.length > 60) return;
    if (/[.!?,;:"”’)]$/.test(trimmed)) return;
    if ((trimmed.match(WORD) ?? []).length < 2) return;
    const list = occurrences.get(trimmed) ?? [];
    list.push(index);
    occurrences.set(trimmed, list);
  });

  const furniture = new Set<string>();
  for (const [line, positions] of occurrences) {
    if (positions.length < 5) continue;
    const first = positions[0] ?? 0;
    const last = positions[positions.length - 1] ?? 0;
    const spansDocument = first < lines.length * 0.3 && last > lines.length * 0.7;
    if (!spansDocument) continue;
    furniture.add(line);
    if (stats.repeatedHeaderSamples.length < 12) stats.repeatedHeaderSamples.push(line);
  }

  if (furniture.size === 0) return lines;

  return lines.filter((line) => {
    const trimmed = line.trim();
    if (furniture.has(trimmed)) {
      stats.repeatedHeaderLines += 1;
      return false;
    }
    return true;
  });
}

/** Repair lines where OCR has spaced out every letter: "T H E  D R E A M". */
function repairSpacedLetters(input: string, stats: CleanStats): string {
  return input
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.length < 12) return line;
      if (!/^(?:\p{L}\s+){5,}\p{L}$/u.test(trimmed)) return line;
      stats.spacedOutLetterLines += 1;
      return trimmed.replace(/\s+/g, '');
    })
    .join('\n');
}

/**
 * Clean a book body.
 *
 * `body` should already have the Gutenberg wrapper removed — see
 * `splitGutenbergSource`. This function only touches the text itself.
 */
export function cleanReferenceText(body: string): CleanResult {
  const stats = emptyStats();
  const normalised = normaliseCharacters(body);
  stats.controlCharsRemoved = normalised.removed;

  let lines = normalised.text.split('\n');

  lines = lines.map((line) => line.replace(/[ \t]+$/g, '').replace(/[ \t]{2,}/g, ' '));

  lines = repairSpacedLetters(lines.join('\n'), stats).split('\n');

  // Words that occur inside a line, i.e. not broken by a line wrap. Compounds
  // are kept hyphenated so a wrapped "well-known" can be recognised as one.
  const standaloneWords = new Set<string>();
  for (const line of lines) {
    for (const word of line.toLowerCase().match(WORD_OR_COMPOUND) ?? []) {
      if (word.length >= 4) standaloneWords.add(word);
    }
  }

  lines = rejoinHyphenatedLines(lines, standaloneWords, stats);

  // Page numbers sit alone on their own line. Requiring blank lines either side
  // means a bare number inside a list or a dream entry is left in place.
  const kept: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const trimmed = line.trim();
    const previousBlank = index === 0 || (lines[index - 1] ?? '').trim().length === 0;
    const nextBlank = index === lines.length - 1 || (lines[index + 1] ?? '').trim().length === 0;
    const isPageNumber =
      /^(?:[\[(]?(?:page|p\.)?\s*\d{1,4}[\]).]?)$/i.test(trimmed) && trimmed.length <= 8;

    if (isPageNumber && previousBlank && nextBlank) {
      stats.pageNumberLines += 1;
      continue;
    }

    kept.push(line);
  }

  lines = removeRunningHeaders(kept, stats);

  // Collapse runs of blank lines to a single paragraph break.
  const collapsed: string[] = [];
  let blanks = 0;
  for (const line of lines) {
    if (line.trim().length === 0) {
      blanks += 1;
      if (blanks > 1) {
        stats.blankRunsCollapsed += 1;
        continue;
      }
    } else {
      blanks = 0;
    }
    collapsed.push(line);
  }

  return { text: collapsed.join('\n').trim(), stats };
}
