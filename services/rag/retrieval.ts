import type { Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { cosineSimilarity, embedText, lexicalOverlap, tokenize } from '@/services/ai';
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
  score: number;
  vectorScore: number;
  lexicalScore: number;
  symbolOverlap: number;
  matchedSymbols: string[];
}

export interface RetrievalInput {
  /** The dream text (already normalised). */
  text: string;
  extraction: ExtractionResult;
  /** Optional tradition bias, e.g. from the selected interpretation style. */
  preferredTraditions?: Tradition[];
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
  const candidateLimit = options.candidateLimit ?? 240;
  const perDocumentLimit = options.perDocumentLimit ?? 2;

  const symbolSlugs = input.extraction.symbols.map((symbol) => symbol.slug);
  const keywordTerms = Array.from(
    new Set([
      ...input.extraction.symbols.map((symbol) => symbol.canonicalName.toLowerCase()),
      ...input.extraction.themes,
      ...tokenize(input.text).slice(0, 40),
    ]),
  );

  const preferred = input.preferredTraditions ?? [];

  const candidates = await prisma.referenceChunk.findMany({
    where: {
      document: { enabled: true, processingState: 'READY' },
      ...(symbolSlugs.length > 0 || keywordTerms.length > 0
        ? {
            OR: [
              ...(symbolSlugs.length > 0 ? [{ symbolSlugs: { hasSome: symbolSlugs } }] : []),
              ...(keywordTerms.length > 0 ? [{ keywords: { hasSome: keywordTerms } }] : []),
            ],
          }
        : {}),
    },
    select: {
      id: true,
      documentId: true,
      content: true,
      page: true,
      chapter: true,
      section: true,
      embedding: true,
      symbolSlugs: true,
      tradition: true,
      document: { select: { title: true, author: true, tradition: true } },
    },
    take: candidateLimit,
    orderBy: { id: 'asc' },
  });

  if (candidates.length === 0) return [];

  const queryText = buildRetrievalQuery(input);
  const queryVector = await embedText(queryText);

  const scored = candidates.map((candidate) => {
    const vectorScore = queryVector.length > 0
      ? Math.max(0, cosineSimilarity(queryVector, candidate.embedding))
      : 0;
    const lexicalScore = lexicalOverlap(queryText, candidate.content);

    const matchedSymbols = candidate.symbolSlugs.filter((slug) => symbolSlugs.includes(slug));
    const symbolOverlap =
      symbolSlugs.length === 0 ? 0 : matchedSymbols.length / Math.min(symbolSlugs.length, 4);

    const tradition = candidate.document.tradition;
    const traditionBoost = preferred.includes(tradition) ? 0.08 : 0;

    const score =
      0.5 * vectorScore + 0.27 * lexicalScore + 0.23 * symbolOverlap + traditionBoost;

    const passage: RetrievedPassage = {
      chunkId: candidate.id,
      documentId: candidate.documentId,
      title: candidate.document.title,
      author: candidate.document.author,
      tradition,
      content: candidate.content,
      page: candidate.page,
      chapter: candidate.chapter,
      section: candidate.section,
      score: Math.round(score * 10_000) / 10_000,
      vectorScore: Math.round(vectorScore * 10_000) / 10_000,
      lexicalScore: Math.round(lexicalScore * 10_000) / 10_000,
      symbolOverlap: Math.round(symbolOverlap * 10_000) / 10_000,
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
}

export async function getRetrievalStats(): Promise<RetrievalStats> {
  const [documentCount, chunkCount, readyDocuments, failedDocuments, models] = await Promise.all([
    prisma.referenceDocument.count(),
    prisma.referenceChunk.count(),
    prisma.referenceDocument.count({ where: { processingState: 'READY', enabled: true } }),
    prisma.referenceDocument.count({ where: { processingState: 'FAILED' } }),
    prisma.referenceChunk.groupBy({ by: ['embeddingModel'], _count: { _all: true } }),
  ]);

  return {
    documentCount,
    chunkCount,
    readyDocuments,
    failedDocuments,
    embeddingModels: models
      .map((row) => row.embeddingModel)
      .filter((value): value is string => Boolean(value)),
  };
}

/**
 * Assemble the evidence block inserted into the model prompt.
 * Sources are numbered so the model can cite them and the UI can link back.
 */
export function formatEvidence(passages: readonly RetrievedPassage[]): string {
  if (passages.length === 0) return '';

  const maxChars = getServerEnv().RAG_MAX_CONTEXT_CHARS;
  const parts: string[] = [];
  let used = 0;

  passages.forEach((passage, index) => {
    const header = `[${index + 1}] ${passage.title} — ${passage.author} (${passage.tradition})`;
    const body = passage.content;
    const block = `${header}\n${body}`;
    if (used + block.length > maxChars) return;
    used += block.length;
    parts.push(block);
  });

  return parts.join('\n\n');
}
