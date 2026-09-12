import { createHash } from 'node:crypto';

/**
 * Duplicate detection.
 *
 * Four independent signals are checked, strongest first. Crucially, language is
 * part of identity: Freud's *Die Traumdeutung* and its English translation *The
 * Interpretation of Dreams* share an author and a work but are different texts
 * in different languages, and both belong in the corpus. Treating them as
 * duplicates would silently delete the German original.
 */

export interface DedupeCandidate {
  /** Stable key used in reports — the source file name. */
  key: string;
  gutenbergId: string | null;
  title: string;
  author: string;
  language: string;
  /** SHA-256 of the source file bytes. */
  checksum: string;
  /** SHA-256 of the normalised text. */
  contentHash: string;
  sizeBytes: number;
}

export type DuplicateReason =
  | 'gutenberg-id'
  | 'title-author-language'
  | 'file-checksum'
  | 'content-hash';

export interface DuplicatePair {
  keep: string;
  drop: string;
  reason: DuplicateReason;
  detail: string;
}

export interface DedupeResult {
  duplicates: DuplicatePair[];
  /** Keys that survive and should be indexed. */
  unique: string[];
  /** key → keys it duplicates (for the report). */
  duplicateOf: Map<string, DuplicatePair>;
}

/** Lowercase, strip accents-free punctuation and leading articles. */
export function normaliseTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\b(?:the|a|an|der|die|das|den|dem|le|la|les|un|une|des|den)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normaliseAuthor(author: string): string {
  return author
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** SHA-256 of the raw file. */
export function fileChecksum(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * SHA-256 of the *content*, not the file. Two transcriptions of the same book
 * differ in line breaks, running heads and encoding, so the hash is taken over
 * letters and digits only.
 */
export function contentHash(text: string): string {
  const normalised = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return createHash('sha256').update(normalised).digest('hex');
}

/**
 * Find duplicates among `candidates`.
 *
 * The larger file wins when two sources are otherwise identical; the loser is
 * reported but never indexed twice. Nothing is deleted — a duplicate is simply
 * not given its own document.
 */
export function detectDuplicates(candidates: readonly DedupeCandidate[]): DedupeResult {
  const duplicates: DuplicatePair[] = [];
  const duplicateOf = new Map<string, DuplicatePair>();
  const unique: string[] = [];

  const byGutenberg = new Map<string, DedupeCandidate>();
  const byTitleAuthor = new Map<string, DedupeCandidate>();
  const byChecksum = new Map<string, DedupeCandidate>();
  const byContent = new Map<string, DedupeCandidate>();

  // Largest first, so the "keep" choice is deterministic and sensible.
  const ordered = [...candidates].sort((a, b) => b.sizeBytes - a.sizeBytes);

  for (const candidate of ordered) {
    const gutenbergKey = candidate.gutenbergId
      ? `${candidate.gutenbergId}::${candidate.language}`
      : null;
    const titleKey = `${normaliseTitle(candidate.title)}::${normaliseAuthor(candidate.author)}::${candidate.language}`;

    const match =
      (gutenbergKey ? byGutenberg.get(gutenbergKey) : undefined) ??
      byTitleAuthor.get(titleKey) ??
      byChecksum.get(candidate.checksum) ??
      byContent.get(candidate.contentHash);

    if (match) {
      const reason: DuplicateReason =
        gutenbergKey && byGutenberg.get(gutenbergKey) === match
          ? 'gutenberg-id'
          : byTitleAuthor.get(titleKey) === match
            ? 'title-author-language'
            : byChecksum.get(candidate.checksum) === match
              ? 'file-checksum'
              : 'content-hash';

      const pair: DuplicatePair = {
        keep: match.key,
        drop: candidate.key,
        reason,
        detail:
          reason === 'gutenberg-id'
            ? `same Project Gutenberg ID #${candidate.gutenbergId} and language "${candidate.language}"`
            : reason === 'file-checksum'
              ? 'byte-identical source file'
              : reason === 'content-hash'
                ? 'identical text after normalisation'
                : `same normalised title and author in "${candidate.language}"`,
      };

      duplicates.push(pair);
      duplicateOf.set(candidate.key, pair);
      continue;
    }

    unique.push(candidate.key);
    if (gutenbergKey) byGutenberg.set(gutenbergKey, candidate);
    byTitleAuthor.set(titleKey, candidate);
    byChecksum.set(candidate.checksum, candidate);
    byContent.set(candidate.contentHash, candidate);
  }

  // Report in a stable order rather than by size.
  unique.sort((a, b) => a.localeCompare(b));
  duplicates.sort((a, b) => a.drop.localeCompare(b.drop));

  return { duplicates, unique, duplicateOf };
}
