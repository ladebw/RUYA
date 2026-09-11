import { prisma } from '@/db/client';

export interface DreamSearchHit {
  id: string;
  title: string;
  excerpt: string;
  dreamDate: Date;
}

export interface SymbolSearchHit {
  slug: string;
  canonicalName: string;
  category: string;
  description: string;
}

export interface ReferenceSearchHit {
  id: string;
  title: string;
  author: string;
  tradition: string;
  excerpt: string;
}

export interface UnifiedSearchResults {
  query: string;
  dreams: DreamSearchHit[];
  symbols: SymbolSearchHit[];
  references: ReferenceSearchHit[];
  total: number;
}

function excerpt(text: string, query: string, length = 180): string {
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return text.slice(0, length).trim();

  const start = Math.max(0, index - 60);
  const slice = text.slice(start, start + length).trim();
  return `${start > 0 ? '…' : ''}${slice}${start + length < text.length ? '…' : ''}`;
}

/**
 * Unified search across the dreamer's dreams, the symbol library and the
 * reference collection.
 *
 * Dreams are filtered by `userId`; symbols and references are global, public
 * material. A minimum query length prevents full-table scans on single letters.
 */
export async function unifiedSearch(
  userId: string,
  rawQuery: string,
  options: { limit?: number } = {},
): Promise<UnifiedSearchResults> {
  const query = rawQuery.trim();
  const limit = Math.min(20, Math.max(1, options.limit ?? 8));

  if (query.length < 2) {
    return { query, dreams: [], symbols: [], references: [], total: 0 };
  }

  const [dreams, symbols, references] = await Promise.all([
    prisma.dream.findMany({
      where: {
        userId,
        isDraft: false,
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { content: { contains: query, mode: 'insensitive' } },
          { symbols: { some: { canonicalName: { contains: query, mode: 'insensitive' } } } },
        ],
      },
      select: { id: true, title: true, content: true, dreamDate: true },
      orderBy: { dreamDate: 'desc' },
      take: limit,
    }),
    prisma.symbol.findMany({
      where: {
        OR: [
          { canonicalName: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
          { aliases: { some: { alias: { contains: query, mode: 'insensitive' } } } },
        ],
      },
      select: { slug: true, canonicalName: true, category: true, description: true },
      orderBy: [{ popularity: 'desc' }, { canonicalName: 'asc' }],
      take: limit,
    }),
    prisma.referenceChunk.findMany({
      where: {
        document: { enabled: true, processingState: 'READY' },
        content: { contains: query, mode: 'insensitive' },
      },
      select: {
        content: true,
        document: { select: { id: true, title: true, author: true, tradition: true } },
      },
      take: limit,
    }),
  ]);

  const referenceHits: ReferenceSearchHit[] = [];
  const seenDocuments = new Set<string>();

  for (const chunk of references) {
    if (seenDocuments.has(chunk.document.id)) continue;
    seenDocuments.add(chunk.document.id);
    referenceHits.push({
      id: chunk.document.id,
      title: chunk.document.title,
      author: chunk.document.author,
      tradition: chunk.document.tradition,
      excerpt: excerpt(chunk.content, query),
    });
  }

  return {
    query,
    dreams: dreams.map((dream) => ({
      id: dream.id,
      title: dream.title,
      excerpt: excerpt(dream.content, query),
      dreamDate: dream.dreamDate,
    })),
    symbols: symbols.map((symbol) => ({
      slug: symbol.slug,
      canonicalName: symbol.canonicalName,
      category: symbol.category,
      description: symbol.description,
    })),
    references: referenceHits,
    total: dreams.length + symbols.length + referenceHits.length,
  };
}
