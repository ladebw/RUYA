import type { ProcessingState, Tradition } from '@prisma/client';

import { prisma } from '@/db/client';
import { embedTexts } from '@/services/ai';
import { chunkText, type TextChunk } from '@/services/rag/chunking';
import { getTaxonomyIndex, buildTermPattern } from '@/services/symbols/taxonomy';

export interface IngestResult {
  documentId: string;
  state: ProcessingState;
  chunkCount: number;
  error?: string;
}

interface IngestOptions {
  /** Original text of the document. */
  text: string;
  chapter?: string | null;
  /** Pre-computed chunks, skipping the splitter. */
  chunks?: TextChunk[];
}

/**
 * Tag each chunk with the symbols it discusses.
 *
 * This is what makes candidate generation cheap: retrieval can ask the database
 * for chunks that mention the dream's symbols instead of scanning the library.
 */
export function tagChunkSymbols(content: string): string[] {
  const index = getTaxonomyIndex();
  const lower = content.toLowerCase();
  const slugs = new Set<string>();

  for (const [term, slug] of index.termToSlug) {
    if (term.length < 3) continue;
    const pattern = buildTermPattern(term);
    if (pattern.test(lower)) slugs.add(slug);
  }

  return Array.from(slugs);
}

/**
 * Ingest (or re-ingest) a reference document.
 *
 * Pipeline: parsing → chunking → embedding → ready. State is written at each
 * step so /admin/references can show honest progress rather than a spinner.
 */
export async function ingestDocument(
  documentId: string,
  options: IngestOptions,
): Promise<IngestResult> {
  const document = await prisma.referenceDocument.findUnique({
    where: { id: documentId },
    select: { id: true, tradition: true, language: true },
  });

  if (!document) {
    return { documentId, state: 'FAILED', chunkCount: 0, error: 'Document not found' };
  }

  try {
    await prisma.$transaction([
      prisma.referenceChunk.deleteMany({ where: { documentId } }),
      prisma.referenceDocument.update({
        where: { id: documentId },
        data: { processingState: 'CHUNKING', processingError: null, chunkCount: 0 },
      }),
    ]);

    const chunks =
      options.chunks ??
      chunkText(options.text, {
        chapter: options.chapter ?? null,
        section: null,
      });

    if (chunks.length === 0) {
      await prisma.referenceDocument.update({
        where: { id: documentId },
        data: { processingState: 'FAILED', processingError: 'No text could be extracted' },
      });
      return { documentId, state: 'FAILED', chunkCount: 0, error: 'No text could be extracted' };
    }

    await prisma.referenceDocument.update({
      where: { id: documentId },
      data: { processingState: 'EMBEDDING' },
    });

    // Embed in batches so a large document does not exceed request limits.
    const BATCH_SIZE = 32;
    const embedded: number[][] = [];

    for (let index = 0; index < chunks.length; index += BATCH_SIZE) {
      const batch = chunks.slice(index, index + BATCH_SIZE);
      const result = await embedTexts(batch.map((chunk) => chunk.content));
      embedded.push(...result.vectors);
    }

    const embeddingModel = `${await resolveEmbeddingModelName()}`;

    await prisma.$transaction(
      chunks.map((chunk, index) =>
        prisma.referenceChunk.create({
          data: {
            documentId,
            ordinal: index,
            chapter: chunk.chapter,
            section: chunk.section,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
            keywords: chunk.keywords,
            symbolSlugs: tagChunkSymbols(chunk.content),
            embedding: embedded[index] ?? [],
            embeddingModel,
            tradition: document.tradition as Tradition,
          },
        }),
      ),
    );

    await prisma.referenceDocument.update({
      where: { id: documentId },
      data: {
        processingState: 'READY',
        processingError: null,
        chunkCount: chunks.length,
        processedAt: new Date(),
      },
    });

    return { documentId, state: 'READY', chunkCount: chunks.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown ingestion error';
    await prisma.referenceDocument.update({
      where: { id: documentId },
      data: { processingState: 'FAILED', processingError: message },
    });
    return { documentId, state: 'FAILED', chunkCount: 0, error: message };
  }
}

async function resolveEmbeddingModelName(): Promise<string> {
  // Kept local to avoid a circular import with the provider factory.
  const { getEmbeddingProvider } = await import('@/services/ai');
  return getEmbeddingProvider().model;
}
