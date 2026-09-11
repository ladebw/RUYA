import type { SymbolCategory } from '@prisma/client';

import { SEED_SYMBOLS, type SeedSymbol } from '@/content/symbols';
import { buildTermPattern, uniqueTerms } from '@/services/symbols/matcher';

export interface TaxonomyEntry {
  slug: string;
  canonicalName: string;
  category: SymbolCategory;
  description: string;
  /** Every surface form that should trigger this symbol, lower-cased. */
  terms: string[];
  relatedSymbols: string[];
}

export interface TaxonomyIndex {
  entries: TaxonomyEntry[];
  bySlug: Map<string, TaxonomyEntry>;
  /** term → slug, for O(1) lookups during matching. */
  termToSlug: Map<string, string>;
}

/**
 * Build the matcher index once per process. The index merges the curated
 * content pack with any symbols an administrator added in the database.
 */
export function buildTaxonomyIndex(extra: readonly SeedSymbol[] = []): TaxonomyIndex {
  const entries: TaxonomyEntry[] = [];
  const bySlug = new Map<string, TaxonomyEntry>();
  const termToSlug = new Map<string, string>();

  for (const seed of [...SEED_SYMBOLS, ...extra]) {
    if (bySlug.has(seed.slug)) continue;

    const terms = uniqueTerms(seed);
    const entry: TaxonomyEntry = {
      slug: seed.slug,
      canonicalName: seed.canonicalName,
      category: seed.category,
      description: seed.description,
      terms,
      relatedSymbols: seed.relatedSymbols,
    };

    entries.push(entry);
    bySlug.set(entry.slug, entry);

    for (const term of terms) {
      // First writer wins, so the curated pack keeps precedence.
      if (!termToSlug.has(term)) termToSlug.set(term, seed.slug);
    }
  }

  return { entries, bySlug, termToSlug };
}

let cachedIndex: TaxonomyIndex | null = null;

export function getTaxonomyIndex(): TaxonomyIndex {
  cachedIndex ??= buildTaxonomyIndex();
  return cachedIndex;
}

export function resetTaxonomyIndex(): void {
  cachedIndex = null;
}

/** Longest-first so "childhood home" is matched before "home". */
export function sortedTermsByLength(index: TaxonomyIndex): string[] {
  const terms = Array.from(index.termToSlug.keys());
  terms.sort((a, b) => b.length - a.length);
  return terms;
}

export { buildTermPattern };
