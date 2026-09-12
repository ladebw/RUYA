import type { Prisma, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { cosineSimilarity, embedText, lexicalOverlap, queryCoverage, tokenize } from '@/services/ai';
import { TOPIC_CATEGORY_AFFINITY } from '@/services/references/categories';
import type { ExtractionResult } from '@/services/symbols/extractor';

export interface RetrievedPassage {
  chunkId: string;
  documentId: string;
  title: string;
  author: string;
  tradition: Tradition;
  content: string;
  page: number | null;
  chapter: string | null;
  section: string | null;
  /** Where the text came from, e.g. "Project Gutenberg eBook #926". */
  source: string | null;
  language: string | null;
  categories: string[];
  /** False while the chunk has no vector yet. */
  hasEmbedding: boolean;
  score: number;
  vectorScore: number;
  lexicalScore: number;
  symbolOverlap: number;
  categoryAffinity: number;
  /** Set when the chunk's chapter or section names one of its symbols. */
  locationBoost: number;
  matchedSymbols: string[];
}

export interface RetrievalInput {
  /** The dream text (already normalised). */
  text: string;
  extraction: ExtractionResult;
  /** Optional tradition bias, e.g. from the selected interpretation style. */
  preferredTraditions?: Tradition[];
  /** Detected reading topic, used for a small category affinity boost. */
  topic?: string | null;
}

export interface RetrievalOptions {
  topK?: number;
  /** Maximum chunks pulled from the database before reranking. */
  candidateLimit?: number;
  /** Maximum passages from any single document, for diversity. */
  perDocumentLimit?: number;
}

/** Maps an interpretation style to the traditions it should favour. */
export const STYLE_TRADITION_BIAS: Record<string, Tradition[]> = {
  BALANCED: [],
  TRADITIONAL: ['CLASSICAL_ARABIC', 'ISLAMIC', 'FOLKLORE', 'RELIGIOUS', 'MYTHOLOGY'],
  PSYCHOLOGICAL: ['MODERN_PSYCHOLOGY', 'FREUDIAN', 'NEUROSCIENCE'],
  JUNGIAN: ['JUNGIAN', 'MYTHOLOGY'],
  SYMBOLIC: ['CULTURAL', 'MYTHOLOGY', 'RELIGIOUS', 'FOLKLORE'],
};

/**
 * Build the retrieval query from the dream rather than sending the whole dream
 * as one string — symbol terms and themes are better anchors than narrative.
 */
export function buildRetrievalQuery(input: RetrievalInput): string {
  const symbolTerms = input.extraction.symbols.flatMap((symbol) => [
    symbol.canonicalName,
    symbol.rawTerm,
  ]);
  const parts = [
    symbolTerms.join(' '),
    input.extraction.themes.join(' '),
    input.extraction.emotions.map((emotion) => emotion.label).join(' '),
    input.text.slice(0, 600),
  ];
  return parts.filter((part) => part.trim().length > 0).join('\n');
}

/**
 * Retrieve the reference passages that will ground an interpretation.
 *
 * Candidate generation is a bounded database query keyed on the dream's symbols
 * and keywords; reranking then blends vector similarity, lexical overlap and
 * symbol agreement. Only the surviving passages are sent to the model, so the
 * prompt stays small and every claim can be traced to a source.
 */
export async function retrievePassages(
  input: RetrievalInput,
  options: RetrievalOptions = {},
): Promise<RetrievedPassage[]> {
  const env = getServerEnv();
  if (!env.RAG_ENABLED) return [];

  const topK = options.topK ?? env.RAG_TOP_K;
  const perDocumentLimit = options.perDocumentLimit ?? 2;
  /*
   * Candidate generation is deliberately generous. A dream's key terms include
   * ordinary words ("dream", "water"), so a keyword match alone selects a large
   * slice of the library; truncating that by insertion order used to drop the
   * passages that actually mattered. Symbol matches are therefore fetched
   * first, and the limit is wide enough to hold them all before the broader
   * keyword matches are used to top up.
   */
  const candidateLimit = options.candidateLimit ?? 600;

  const symbolSlugs = input.extraction.symbols.map((symbol) => symbol.slug);
  const keywordTerms = Array.from(
    new Set([
      ...input.extraction.symbols.map((symbol) => symbol.canonicalName.toLowerCase()),
      ...input.extraction.themes,
      ...tokenize(input.text).slice(0, 40),
    ]),
  );

  const preferred = input.preferredTraditions ?? [];
  const affinityCategories = TOPIC_CATEGORY_AFFINITY[input.topic ?? ''] ?? [];

  const candidateSelect = {
    id: true,
    documentId: true,
    content: true,
    page: true,
    chapter: true,
    section: true,
    embedding: true,
    symbolSlugs: true,
    tradition: true,
    language: true,
    categories: true,
    document: {
      select: { title: true, author: true, tradition: true, source: true, categories: true },
    },
  } as const;

  const baseWhere: Prisma.ReferenceChunkWhereInput = {
    document: {
      enabled: true,
      /*
       * A document is retrievable once its chunks are stored, not once its
       * vectors are computed. `INDEXED` and `EMBEDDING_PENDING` both mean the
       * passages exist and can be found by keyword and symbol; only the vector
       * component of the ranking is missing. Gating on `READY` alone would
       * make the entire corpus invisible whenever no embedding provider is
       * configured, which is exactly the state a fresh install is in.
       */
      processingState: { in: ['INDEXED', 'EMBEDDING_PENDING', 'READY'] },
    },
  };

  // Pass 1: passages that discuss one of the dream's symbols. This is the
  // precise signal and must never be crowded out.
  const symbolMatches =
    symbolSlugs.length > 0
      ? await prisma.referenceChunk.findMany({
          where: { ...baseWhere, symbolSlugs: { hasSome: symbolSlugs } },
          select: candidateSelect,
          take: candidateLimit,
          orderBy: { id: 'asc' },
        })
      : [];

  // Pass 2: top up with lexical matches, excluding what pass 1 already found.
  const remaining = candidateLimit - symbolMatches.length;
  const keywordMatches =
    remaining > 0 && keywordTerms.length > 0
      ? await prisma.referenceChunk.findMany({
          where: {
            ...baseWhere,
            keywords: { hasSome: keywordTerms },
            ...(symbolMatches.length > 0
              ? { id: { notIn: symbolMatches.map((chunk) => chunk.id) } }
              : {}),
          },
          select: candidateSelect,
          take: remaining,
          orderBy: { id: 'asc' },
        })
      : [];

  const candidates = [...symbolMatches, ...keywordMatches];

  if (candidates.length === 0) return [];

  const queryText = buildRetrievalQuery(input);
  const queryVector = await embedText(queryText);

  const scored = candidates.map((candidate) => {
    /*
     * A chunk with no vector is ranked on the signals it actually has, with the
     * vector weight redistributed, rather than being silently penalised for a
     * missing modality. Without this, a freshly imported book would always lose
     * to an older document that happens to have been embedded — which would
     * look like a relevance judgement but would only be an artefact of import
     * order.
     */
    const hasEmbedding = candidate.embedding.length > 0 && queryVector.length > 0;
    const vectorScore = hasEmbedding
      ? Math.max(0, cosineSimilarity(queryVector, candidate.embedding))
      : 0;
    /*
     * Coverage carries most of the weight. Jaccard overlap is kept as the
     * smaller term because it rewards a passage whose vocabulary closely
     * matches the query, but on its own it cannot see a short query inside a
     * long passage at all.
     */
    const lexicalScore =
      0.35 * lexicalOverlap(queryText, candidate.content) +
      0.65 * queryCoverage(queryText, candidate.content);

    const matchedSymbols = candidate.symbolSlugs.filter((slug) => symbolSlugs.includes(slug));
    const symbolOverlap =
      symbolSlugs.length === 0 ? 0 : matchedSymbols.length / Math.min(symbolSlugs.length, 4);

    /*
     * Symbol overlap saturates: one mention of "wedding" anywhere in a passage
     * scores the same as a dictionary entry actually about weddings, so a
     * dream of a wedding could surface a novel that happens to mention one.
     * The chunk's own heading breaks the tie — when the structure pass found
     * the symbol in the chapter or section title, the passage is *about* the
     * symbol rather than merely containing it.
     */
    const locationText = `${candidate.chapter ?? ''} ${candidate.section ?? ''}`.toLowerCase();
    const locationBoost =
      matchedSymbols.length > 0 &&
      matchedSymbols.some((slug) => locationText.includes(slug.replace(/-/g, ' ')))
        ? 0.12
        : 0;

    const documentCategories = candidate.document.categories;
    const documentTradition = candidate.document.tradition;

    const traditionBoost = preferred.includes(documentTradition) ? 0.08 : 0;
    // A bias, never a filter: an off-topic passage with strong lexical evidence
    // must still be able to win.
    const categoryAffinity =
      affinityCategories.length === 0
        ? 0
        : affinityCategories.some((category) => documentCategories.includes(category))
          ? 0.06
          : 0;

    const weights = hasEmbedding
      ? { vector: 0.5, lexical: 0.27, symbol: 0.23 }
      : { vector: 0, lexical: 0.54, symbol: 0.46 };

    const score =
      weights.vector * vectorScore +
      weights.lexical * lexicalScore +
      weights.symbol * symbolOverlap +
      traditionBoost +
      categoryAffinity +
      locationBoost;

    const passage: RetrievedPassage = {
      chunkId: candidate.id,
      documentId: candidate.documentId,
      title: candidate.document.title,
      author: candidate.document.author,
      tradition: documentTradition,
      content: candidate.content,
      page: candidate.page,
      chapter: candidate.chapter,
      section: candidate.section,
      source: candidate.document.source,
      language: candidate.language,
      categories: candidate.categories,
      hasEmbedding,
      score: Math.round(score * 10_000) / 10_000,
      vectorScore: Math.round(vectorScore * 10_000) / 10_000,
      lexicalScore: Math.round(lexicalScore * 10_000) / 10_000,
      symbolOverlap: Math.round(symbolOverlap * 10_000) / 10_000,
      categoryAffinity,
      locationBoost,
      matchedSymbols,
    };

    return passage;
  });

  scored.sort((a, b) => b.score - a.score);

  // Enforce diversity: at most `perDocumentLimit` passages per source document.
  const perDocument = new Map<string, number>();
  const selected: RetrievedPassage[] = [];

  for (const passage of scored) {
    const used = perDocument.get(passage.documentId) ?? 0;
    if (used >= perDocumentLimit) continue;
    if (passage.score <= 0) continue;
    perDocument.set(passage.documentId, used + 1);
    selected.push(passage);
    if (selected.length >= topK) break;
  }

  return selected;
}

export interface RetrievalStats {
  documentCount: number;
  chunkCount: number;
  readyDocuments: number;
  failedDocuments: number;
  embeddingModels: string[];
  /** Documents whose chunks are stored and therefore searchable right now. */
  retrievableDocuments: number;
  /** Documents with chunks but no vectors yet. */
  awaitingEmbeddings: number;
  /** Kept in the library but deliberately out of the retrieval index. */
  excludedFromRag: number;
  qualityCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
}

export async function getRetrievalStats(): Promise<RetrievalStats> {
  const [documentCount, chunkCount, readyDocuments, failedDocuments, models, documents] =
    await Promise.all([
      prisma.referenceDocument.count(),
      prisma.referenceChunk.count(),
      prisma.referenceDocument.count({
        where: {
          processingState: { in: ['INDEXED', 'EMBEDDING_PENDING', 'READY'] },
          enabled: true,
        },
      }),
      prisma.referenceDocument.count({ where: { processingState: 'FAILED' } }),
      prisma.referenceChunk.groupBy({ by: ['embeddingModel'], _count: { _all: true } }),
      /*
       * The reference library is small enough to aggregate in memory, and doing
       * it this way avoids a raw query for the array columns. This drives the
       * admin counters only — never retrieval.
       */
      prisma.referenceDocument.findMany({
        select: { categories: true, quality: true, embeddingState: true, enabled: true, chunkCount: true },
      }),
    ]);

  const qualityCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  let awaitingEmbeddings = 0;
  let excludedFromRag = 0;

  for (const document of documents) {
    if (document.chunkCount === 0) continue;
    qualityCounts[document.quality ?? 'UNASSESSED'] =
      (qualityCounts[document.quality ?? 'UNASSESSED'] ?? 0) + 1;
    for (const category of document.categories) {
      categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
    }
    if (document.embeddingState === 'PENDING') awaitingEmbeddings += 1;
    if (!document.enabled) excludedFromRag += 1;
  }

  return {
    documentCount,
    chunkCount,
    readyDocuments,
    failedDocuments,
    embeddingModels: models
      .map((row) => row.embeddingModel)
      .filter((value): value is string => Boolean(value)),
    retrievableDocuments: readyDocuments,
    awaitingEmbeddings,
    excludedFromRag,
    qualityCounts,
    categoryCounts,
  };
}

/**
 * Assemble the evidence block inserted into the model prompt.
 *
 * Every passage is labelled with its full provenance — title, author, and the
 * chapter or section it came from — so the model can attribute a claim instead
 * of asserting it. The instruction to phrase historical material as reported
 * belief lives in the prompt itself; this only makes the attribution available.
 */
export function formatEvidence(passages: readonly RetrievedPassage[]): string {
  if (passages.length === 0) return '';

  const maxChars = getServerEnv().RAG_MAX_CONTEXT_CHARS;
  const parts: string[] = [];
  let used = 0;

  passages.forEach((passage, index) => {
    const location = [passage.chapter, passage.section].filter(Boolean).join(' · ');
    const header = [
      `[${index + 1}] ${passage.title} — ${passage.author}`,
      location || null,
      passage.source || null,
      `tradition: ${passage.tradition}`,
    ]
      .filter(Boolean)
      .join(' | ');
    const body = passage.content;
    const block = `${header}\n${body}`;
    if (used + block.length > maxChars) return;
    used += block.length;
    parts.push(block);
  });

  return parts.join('\n\n');
}
