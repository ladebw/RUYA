/**
 * Project Gutenberg source handling.
 *
 * Everything here is about separating *the book* from the *distribution
 * wrapper* around it: the licence preamble, the release metadata, the licence
 * footer, and the volunteer/transcriber notes. None of the wrapper may reach an
 * embedding — it is identical across thousands of books and would act as noise
 * that makes unrelated documents look similar.
 *
 * The metadata recovered here is only ever what the file actually states. When
 * a field is absent it stays absent; nothing is inferred.
 */

export interface GutenbergMetadata {
  title: string | null;
  author: string | null;
  language: string | null;
  /** Raw release date string, e.g. "May 17, 2021". */
  releaseDate: string | null;
  /** Year parsed out of the release date, when one is present. */
  releaseYear: number | null;
  updatedDate: string | null;
  ebookId: string | null;
  credits: string | null;
  /** True when a Project Gutenberg START marker was found. */
  isGutenberg: boolean;
}

export interface ParsedSource {
  metadata: GutenbergMetadata;
  /** The book itself, with wrapper removed but text otherwise untouched. */
  body: string;
}

export const PG_LICENSE_HINT =
  'Project Gutenberg License (public domain in the United States)';

const START_MARKER = /\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;
const END_MARKER = /\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;

/**
 * Decode a source file.
 *
 * These files are UTF-8 in practice, but a stray Latin-1 file would otherwise
 * decode to thousands of replacement characters and silently poison the index,
 * so the replacement count decides whether to fall back.
 */
export function decodeSource(buffer: Buffer): { text: string; encoding: string; replacements: number } {
  const utf8 = buffer.toString('utf8');
  const replacements = (utf8.match(/\uFFFD/g) ?? []).length;

  // A handful of replacement characters in a very large book is tolerable;
  // a meaningful density means the file is not UTF-8.
  if (replacements > 0 && replacements / Math.max(1, utf8.length) > 1 / 50_000) {
    return { text: buffer.toString('latin1'), encoding: 'latin1', replacements };
  }

  return { text: utf8, encoding: 'utf-8', replacements };
}

function field(text: string, label: string): string | null {
  // Gutenberg header fields are line-anchored and may have trailing spaces.
  const match = new RegExp(`^${label}:\\s*(.+?)\\s*$`, 'im').exec(text);
  return match?.[1]?.trim() ?? null;
}

function parseYear(value: string | null): number | null {
  if (!value) return null;
  const match = /\b(1[0-9]{3}|20[0-2][0-9])\b/.exec(value);
  return match ? Number(match[1]) : null;
}

/** Read the release metadata without touching the body. */
export function parseGutenbergMetadata(text: string): GutenbergMetadata {
  const headerEnd = text.search(START_MARKER);
  const header = headerEnd >= 0 ? text.slice(0, headerEnd) : text.slice(0, 4000);

  const releaseDate = field(header, 'Release date') ?? field(header, 'Release Date');
  const ebookId =
    /\[eBook\s*#(\d+)\]/i.exec(header)?.[1] ??
    /gutenberg\.org\/(?:ebooks|files)\/(\d+)/i.exec(header)?.[1] ??
    null;

  return {
    title: field(header, 'Title'),
    author: field(header, 'Author'),
    language: field(header, 'Language'),
    releaseDate,
    releaseYear: parseYear(releaseDate),
    updatedDate: field(header, 'Most recently updated'),
    ebookId,
    credits: field(header, 'Credits'),
    isGutenberg: headerEnd >= 0,
  };
}

/**
 * Editorial material that sits between the START marker and the book proper.
 * It is volunteer and transcriber apparatus, not the author's text.
 */
const EDITORIAL_PREAMBLE_LINE =
  /^(?:produced by|transcribed by|scanned by|credits:|distributed proofread|proofread(?:ing)? team|transcriber'?s? notes?|note:|anmerkungen zur transkription|this (?:ebook|etext) is|\[illustration\b|\[decoration\b|\*\s*\*\s*\*\s*\*)/i;

/**
 * Bracketed notes. Bounded to 3000 characters so an unclosed `[` cannot cause a
 * runaway match that swallows the book.
 */
const EDITORIAL_BRACKET =
  /\[\s*(?:anmerkungen zur transkription|transcriber|transcription|illustration|decoration|blank page|page \d+)[^\]]{0,3000}?\]/gi;

/** `_italics_` and `=bold=` markup around words, which is transcription, not text. */
function stripInlineMarkup(text: string): string {
  return text
    .replace(/([_=])([^\n_=]{1,200}?)\1/g, '$2')
    .replace(/\[Pg\s+\d+\]/gi, '')
    .replace(/\[\d+\]/g, '');
}

/**
 * Drop the note block immediately after the START marker.
 *
 * Deliberately literal: only lines that openly declare themselves as production
 * or transcription apparatus are removed, plus the bracketed note they belong
 * to. There is no fuzzy "looks like a continuation" rule, because a book's own
 * opening line ("Die Traumdeutung") looks exactly like one and must survive.
 *
 * Bounded to the first 6000 characters: if nothing declares itself as
 * apparatus, we keep the text rather than risk eating the start of the book.
 */
export function stripEditorialPreamble(body: string): { text: string; removedChars: number } {
  const limit = Math.min(body.length, 6000);
  let head = body.slice(0, limit);
  const tail = body.slice(limit);
  let removed = 0;

  head = head.replace(EDITORIAL_BRACKET, (match) => {
    removed += match.length;
    return '\n';
  });

  const lines = head.split('\n');
  let index = 0;

  while (index < lines.length) {
    const raw = lines[index] ?? '';
    const trimmed = raw.trim();

    // Blank lines at the very start carry no meaning, so they may be consumed.
    if (trimmed.length === 0 || EDITORIAL_PREAMBLE_LINE.test(trimmed)) {
      removed += raw.length + 1;
      index += 1;
      continue;
    }

    break;
  }

  if (removed === 0) return { text: body, removedChars: 0 };
  return { text: lines.slice(index).join('\n') + tail, removedChars: removed };
}

export interface SplitSourceResult extends ParsedSource {
  /** Characters discarded as wrapper, for the validation report. */
  removedHeaderChars: number;
  removedFooterChars: number;
}

/**
 * Split a decoded file into its book body and its stated metadata.
 *
 * The footer is located by the END marker rather than by searching for licence
 * phrases, because the licence text itself is what we are trying to exclude.
 */
export function splitGutenbergSource(text: string): SplitSourceResult {
  const metadata = parseGutenbergMetadata(text);

  const startMatch = START_MARKER.exec(text);
  let body: string;
  let removedHeaderChars: number;

  if (startMatch) {
    const startEnd = startMatch.index + startMatch[0].length;
    removedHeaderChars = startEnd;
    body = text.slice(startEnd);
  } else {
    removedHeaderChars = 0;
    body = text;
  }

  let removedFooterChars = 0;
  const endMatch = END_MARKER.exec(body);
  if (endMatch) {
    removedFooterChars = body.length - endMatch.index;
    body = body.slice(0, endMatch.index);
  }

  // Some files also repeat the licence in the body without an END marker.
  const licenceAt = body.search(
    /^\s*(?:\*\s*){3}\s*(?:END OF|START OF) THE PROJECT GUTENBERG|^End of (?:the )?Project Gutenberg/i,
  );
  if (licenceAt > 0) {
    removedFooterChars += body.length - licenceAt;
    body = body.slice(0, licenceAt);
  }

  const preamble = stripEditorialPreamble(body);
  removedHeaderChars += preamble.removedChars;

  return {
    metadata,
    body: stripInlineMarkup(preamble.text),
    removedHeaderChars,
    removedFooterChars,
  };
}
