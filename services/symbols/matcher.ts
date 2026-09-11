function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when the term contains Arabic-script characters. */
function isArabicTerm(term: string): boolean {
  return /[\u0600-\u06ff]/u.test(term);
}

/**
 * Arabic attaches conjunctions and prepositions directly to the following word
 * — "and a door" is written `وبابًا`, with no space. JavaScript's `\b` is
 * ASCII-based and does not help here, so the leading boundary for an
 * Arabic-script term additionally permits the common clitics (و ف ب ك ل).
 * Without this, `باب` would never match `وبابًا`.
 */
const ARABIC_CLITICS = 'وفبكل';

/**
 * Word-ish boundaries that work for Latin and Arabic script alike.
 *
 * The lookahead keeps the trailing boundary strict so `باب` does not match
 * inside an unrelated longer word it merely starts.
 */
export function buildTermPattern(term: string): RegExp {
  const escaped = escapeRegExp(term);

  if (isArabicTerm(term)) {
    // Either the start of the text, a non-letter/number, or one of the common
    // clitics directly attached to the word.
    return new RegExp(
      `(?:^|[^\\p{L}\\p{N}]|[${ARABIC_CLITICS}])(${escaped})(?=$|[^\\p{L}\\p{N}])`,
      'giu',
    );
  }

  return new RegExp(`(^|[^\\p{L}\\p{N}])(${escaped})(?=$|[^\\p{L}\\p{N}])`, 'giu');
}

export function uniqueTerms(entry: { canonicalName: string; slug: string; aliases: readonly string[] }): string[] {
  const terms = new Set<string>();
  terms.add(entry.canonicalName.toLowerCase());
  terms.add(entry.slug.replace(/-/g, ' '));

  for (const alias of entry.aliases) {
    const cleaned = alias.trim().toLowerCase();
    if (cleaned.length > 1) terms.add(cleaned);
  }

  return Array.from(terms);
}
