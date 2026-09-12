import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type {
  EmbeddingState,
  ProcessingState,
  SourceQuality,
} from '@prisma/client';

import { prisma } from '@/db/client';
import { tagChunkSymbols } from '@/services/rag/ingest';
import type { ReferenceCategory } from '@/services/references/categories';
import { classifyDocument, extractPublicationYear, type ClassificationEvidence } from '@/services/references/classify';
import { cleanReferenceText, type CleanStats } from '@/services/references/clean';
import {
  contentHash,
  detectDuplicates,
  fileChecksum,
  type DedupeCandidate,
  type DuplicatePair,
} from '@/services/references/dedupe';
import {
  decodeSource,
  PG_LICENSE_HINT,
  splitGutenbergSource,
  type GutenbergMetadata,
} from '@/services/references/gutenberg';
import { detectLanguage, languageName } from '@/services/references/language';
import {
  chunkStructuredDocument,
  detectStructure,
  type CorpusChunk,
  type StructureStrategy,
} from '@/services/references/structure';

/**
 * The reference corpus import pipeline.
 *
 * discover → clean → classify → deduplicate → chunk → store → index → report
 *
 * Two properties are non-negotiable here:
 *
 *  - **Nothing is invented.** Metadata comes from the file's own header, or it
 *    stays null. The one derived year is only accepted when the book states a
 *    publication date, never from the Gutenberg release date.
 *  - **Nothing is faked.** When no real embedding provider is configured the
 *    chunks are stored with their vector state marked pending. Placeholder
 *    vectors would produce confident-looking similarity scores computed from
 *    nothing, which is worse than no vectors at all.
 */

export type EmbedMode = 'none' | 'local' | 'provider';

export interface PipelineOptions {
  sourceDir: string;
  outputDir: string;
  dryRun?: boolean;
  limit?: number;
  embed?: EmbedMode;
  log?: (message: string) => void;
}

export interface BookReportRow {
  fileName: string;
  title: string;
  author: string;
  language: string;
  languageMethod: string;
  languageConfidence: number;
  publicationYear: number | null;
  gutenbergId: string | null;
  categories: ReferenceCategory[];
  quality: SourceQuality;
  ragEnabled: boolean;
  excludedReason: string | null;
  chunks: number;
  totalTokens: number;
  averageChunkTokens: number;
  cleanChars: number;
  sourceBytes: number;
  checksum: string;
  strategy: StructureStrategy;
  chapters: number;
  sections: number;
  documentId: string | null;
  processingState: ProcessingState;
  embeddingState: EmbeddingState;
  embeddingModel: string | null;
  warnings: string[];
}

export interface ImportSummary {
  sourceDir: string;
  outputDir: string;
  dryRun: boolean;
  embedMode: EmbedMode;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  discovered: number;
  processed: number;
  failed: number;
  duplicates: DuplicatePair[];
  excludedLiteraryOnly: string[];
  languages: Record<string, number>;
  categoryCounts: Record<string, number>;
  qualityCounts: Record<string, number>;
  totalCleanChars: number;
  totalSourceBytes: number;
  totalChunks: number;
  averageChunkTokens: number;
  documentsReadyForRag: number;
  documentsAwaitingEmbeddings: number;
  suspiciousFiles: Array<{ fileName: string; reason: string }>;
  embedding: { name: string; model: string; realProvider: boolean };
  books: BookReportRow[];
}

interface PreparedBook {
  fileName: string;
  slug: string;
  sourcePath: string;
  sizeBytes: number;
  checksum: string;
  contentHash: string;
  gutenberg: GutenbergMetadata;
  language: string;
  languageMethod: string;
  languageConfidence: number;
  publicationYear: number | null;
  classification: ReturnType<typeof classifyDocument>;
  structure: ReturnType<typeof detectStructure>;
  chunks: CorpusChunk[];
  cleanText: string;
  cleanStats: CleanStats;
  source: string;
  license: string;
  warnings: string[];
}

const CLEAN_CHAR_FLOOR = 20_000;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.txt$/i, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Source string for the citation, built only from stated facts. */
function buildSource(metadata: GutenbergMetadata, fileName: string): string {
  if (metadata.isGutenberg) {
    const id = metadata.ebookId ? `eBook #${metadata.ebookId}` : 'eBook';
    const released = metadata.releaseDate ? `, released ${metadata.releaseDate}` : '';
    return `Project Gutenberg ${id}${released}`;
  }
  return `Local corpus file ${fileName}`;
}

async function discoverFiles(sourceDir: string, limit?: number): Promise<string[]> {
  const entries = await readdir(sourceDir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && /\.txt$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  return limit === undefined ? files : files.slice(0, limit);
}

/**
 * Read, clean and classify one file. No database access happens here, which is
 * what lets `--dry-run` report exactly what a real run would do.
 */
async function prepareBook(sourceDir: string, fileName: string): Promise<PreparedBook> {
  const sourcePath = path.join(sourceDir, fileName);
  const buffer = await readFile(sourcePath);
  const checksum = fileChecksum(buffer);

  const decoded = decodeSource(buffer);
  const warnings: string[] = [];
  if (decoded.encoding !== 'utf-8') {
    warnings.push(`decoded as ${decoded.encoding} (${decoded.replacements} replacement characters in UTF-8)`);
  }

  const split = splitGutenbergSource(decoded.text);
  const cleaned = cleanReferenceText(split.body);

  if (cleaned.text.length < CLEAN_CHAR_FLOOR) {
    warnings.push(`only ${cleaned.text.length} characters of text survived cleaning`);
  }

  const language = detectLanguage(cleaned.text, split.metadata.language);
  if (language.method === 'heuristic' && language.confidence < 0.2) {
    warnings.push(`language detected by heuristic with low confidence (${language.confidence.toFixed(2)})`);
  }
  if (language.method === 'default') {
    warnings.push('no language could be detected; defaulted to English');
  }

  // The author is carried on the document itself; classification reads the text.
  const title = split.metadata.title ?? fileName.replace(/\.txt$/i, '');

  const publicationYear = extractPublicationYear(cleaned.text, split.metadata.releaseYear);

  // Structure first: a dictionary layout is decisive evidence that a book is a
  // reference work, which the classifier needs before judging it as fiction.
  const structure = detectStructure(cleaned.text);
  const classification = classifyDocument({
    title,
    body: cleaned.text,
    releaseYear: split.metadata.releaseYear,
    dictionaryLike: structure.strategy === 'dictionary-entries',
  });

  if (classification.evidence.garbledTokenRatio > 0.02) {
    warnings.push(
      `high proportion of garbled tokens (${(classification.evidence.garbledTokenRatio * 100).toFixed(2)}%), suggesting OCR damage`,
    );
  }
  if (classification.evidence.wordCount < 3_000) {
    warnings.push(`very short text (${classification.evidence.wordCount} words sampled)`);
  }

  const chunks = chunkStructuredDocument(structure);

  if (chunks.length === 0) warnings.push('no chunks could be produced');

  return {
    fileName,
    slug: slugify(fileName),
    sourcePath,
    sizeBytes: buffer.length,
    checksum,
    contentHash: contentHash(cleaned.text),
    gutenberg: split.metadata,
    language: language.code,
    languageMethod: language.method,
    languageConfidence: language.confidence,
    publicationYear,
    classification,
    structure,
    chunks,
    cleanText: cleaned.text,
    cleanStats: cleaned.stats,
    source: buildSource(split.metadata, fileName),
    license: PG_LICENSE_HINT,
    warnings,
  };
}

/** Metadata snapshot stored on every chunk so attribution cannot be lost. */
function chunkMetadata(book: PreparedBook, chunk: CorpusChunk): Record<string, unknown> {
  return {
    documentTitle: book.gutenberg.title,
    documentAuthor: book.gutenberg.author,
    categories: book.classification.categories,
    quality: book.classification.quality,
    language: book.language,
    source: book.source,
    license: book.license,
    fileName: book.fileName,
    gutenbergId: book.gutenberg.ebookId,
    chapter: chunk.chapter,
    section: chunk.section,
    ordinal: chunk.ordinal,
  };
}

async function writeArtifacts(
  outputDir: string,
  books: PreparedBook[],
  manifest: unknown,
): Promise<void> {
  const cleanedDir = path.join(outputDir, 'cleaned');
  const metadataDir = path.join(outputDir, 'metadata');
  const reportsDir = path.join(outputDir, 'reports');

  await Promise.all([
    mkdir(cleanedDir, { recursive: true }),
    mkdir(metadataDir, { recursive: true }),
    mkdir(reportsDir, { recursive: true }),
  ]);

  await writeFile(
    path.join(outputDir, 'raw-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  for (const book of books) {
    await writeFile(path.join(cleanedDir, `${book.slug}.txt`), book.cleanText, 'utf8');
    await writeFile(
      path.join(metadataDir, `${book.slug}.json`),
      `${JSON.stringify(
        {
          fileName: book.fileName,
          slug: book.slug,
          title: book.gutenberg.title,
          author: book.gutenberg.author,
          language: book.language,
          languageMethod: book.languageMethod,
          languageConfidence: book.languageConfidence,
          publicationYear: book.publicationYear,
          gutenberg: book.gutenberg,
          source: book.source,
          license: book.license,
          checksum: book.checksum,
          contentHash: book.contentHash,
          sizeBytes: book.sizeBytes,
          cleanChars: book.cleanText.length,
          cleaning: book.cleanStats,
          classification: {
            categories: book.classification.categories,
            quality: book.classification.quality,
            ragEnabled: book.classification.ragEnabled,
            excludedReason: book.classification.excludedReason,
            tradition: book.classification.tradition,
            evidence: book.classification.evidence,
          },
          structure: {
            strategy: book.structure.strategy,
            chapters: book.structure.chapterCount,
            sections: book.structure.sectionCount,
          },
          chunks: book.chunks.length,
          warnings: book.warnings,
        },
        null,
        2,
      )}\n`,
      'utf8',
    );
  }
}

/**
 * Insert or refresh one document and its chunks.
 *
 * Re-importing the same file replaces its chunks rather than appending, so the
 * pipeline is idempotent and a corrected source cannot leave stale passages
 * behind in the index.
 */
async function persistBook(
  book: PreparedBook,
  embedMode: EmbedMode,
  embedding: { name: string; model: string; realProvider: boolean },
  log: (message: string) => void,
): Promise<{ documentId: string; processingState: ProcessingState; embeddingState: EmbeddingState; embeddingModel: string | null }> {
  const title = book.gutenberg.title ?? book.fileName.replace(/\.txt$/i, '');
  const author = book.gutenberg.author ?? 'Unknown';

  const identity = book.gutenberg.ebookId
    ? { gutenbergId: book.gutenberg.ebookId }
    : { title, author, language: book.language };

  const existing = await prisma.referenceDocument.findFirst({
    where: identity,
    select: { id: true },
  });

  const data = {
    title,
    author,
    publicationYear: book.publicationYear,
    tradition: book.classification.tradition,
    language: book.language,
    copyrightStatus: 'PUBLIC_DOMAIN' as const,
    license: book.license,
    source: book.source,
    description: book.classification.description,
    categories: book.classification.categories,
    quality: book.classification.quality,
    excludedReason: book.classification.excludedReason,
    enabled: book.classification.ragEnabled,
    chunkCount: book.chunks.length,
    cleanCharCount: book.cleanText.length,
    checksum: book.checksum,
    gutenbergId: book.gutenberg.ebookId,
    filePath: book.sourcePath,
    sourceFileName: book.fileName,
    mimeType: 'text/plain',
    sizeBytes: book.sizeBytes,
  };

  const document = existing
    ? await prisma.referenceDocument.update({ where: { id: existing.id }, data, select: { id: true } })
    : await prisma.referenceDocument.create({
        data: { ...data, processingState: 'DISCOVERED' },
        select: { id: true },
      });

  const documentId = document.id;

  // Walk the states so /admin/references shows real progress during a long run.
  await prisma.referenceDocument.update({
    where: { id: documentId },
    data: { processingState: 'CLEANING', processingError: null },
  });
  await prisma.referenceDocument.update({
    where: { id: documentId },
    data: { processingState: 'CLASSIFIED' },
  });

  await prisma.referenceChunk.deleteMany({ where: { documentId } });

  await prisma.referenceDocument.update({
    where: { id: documentId },
    data: { processingState: 'CHUNKED' },
  });

  const shouldEmbed = embedMode === 'provider' ? embedding.realProvider : embedMode === 'local';

  let embeddingModel: string | null = null;
  let embeddingState: EmbeddingState = 'PENDING';
  let vectors: number[][] = book.chunks.map(() => []);

  if (shouldEmbed) {
    const { embedTexts } = await import('@/services/ai');
    const BATCH = 32;
    vectors = [];
    for (let index = 0; index < book.chunks.length; index += BATCH) {
      const batch = book.chunks.slice(index, index + BATCH);
      const result = await embedTexts(batch.map((chunk) => chunk.content));
      vectors.push(...result.vectors);
    }
    embeddingModel = embedding.model;
    embeddingState = 'COMPLETE';
    log(`    embedded ${book.chunks.length} chunks with ${embedding.model}`);
  }

  const rows = book.chunks.map((chunk, index) => ({
    documentId,
    ordinal: chunk.ordinal,
    chapter: chunk.chapter,
    section: chunk.section,
    content: chunk.content,
    tokenCount: chunk.tokenCount,
    language: book.language,
    categories: book.classification.categories,
    embedding: vectors[index] ?? [],
    embeddingModel,
    symbolSlugs: tagChunkSymbols(chunk.content),
    keywords: chunk.keywords,
    tradition: book.classification.tradition,
    metadata: chunkMetadata(book, chunk) as never,
  }));

  const INSERT_BATCH = 200;
  for (let index = 0; index < rows.length; index += INSERT_BATCH) {
    await prisma.referenceChunk.createMany({ data: rows.slice(index, index + INSERT_BATCH) });
  }

  await prisma.referenceDocument.update({
    where: { id: documentId },
    data: { processingState: 'INDEXED' },
  });

  const processingState: ProcessingState = shouldEmbed ? 'READY' : 'EMBEDDING_PENDING';

  await prisma.referenceDocument.update({
    where: { id: documentId },
    data: {
      processingState,
      embeddingState,
      embeddingModel,
      processedAt: new Date(),
    },
  });

  return { documentId, processingState, embeddingState, embeddingModel };
}

export async function runImport(options: PipelineOptions): Promise<ImportSummary> {
  const startedAt = new Date();
  const log = options.log ?? ((): void => {});
  const dryRun = options.dryRun ?? false;
  const embedMode = options.embed ?? 'none';

  const { getEmbeddingProvider } = await import('@/services/ai');
  const provider = getEmbeddingProvider();
  const embedding = {
    name: provider.name,
    model: provider.model,
    realProvider: provider.name !== 'MOCK',
  };

  log(`Source:   ${options.sourceDir}`);
  log(`Output:   ${options.outputDir}`);
  log(`Mode:     ${dryRun ? 'dry run (no database writes)' : 'import'}  ·  embeddings: ${embedMode}`);
  log(
    `Embedder: ${embedding.name} / ${embedding.model}${embedding.realProvider ? '' : '  (local hashing embedder — not a semantic model)'}`,
  );

  const files = await discoverFiles(options.sourceDir, options.limit);
  log(`\nDiscovered ${files.length} .txt file(s)\n`);

  const prepared: PreparedBook[] = [];
  const failures: Array<{ fileName: string; error: string }> = [];

  for (const fileName of files) {
    try {
      const book = await prepareBook(options.sourceDir, fileName);
      prepared.push(book);
      log(
        `  cleaned ${fileName.slice(0, 44).padEnd(46)} ${String(book.chunks.length).padStart(5)} chunks  ${book.classification.categories.join(', ')}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ fileName, error: message });
      log(`  FAILED  ${fileName}: ${message}`);
    }
  }

  // --- Duplicate detection -------------------------------------------------
  const candidates: DedupeCandidate[] = prepared.map((book) => ({
    key: book.fileName,
    gutenbergId: book.gutenberg.ebookId,
    title: book.gutenberg.title ?? book.fileName,
    author: book.gutenberg.author ?? 'Unknown',
    language: book.language,
    checksum: book.checksum,
    contentHash: book.contentHash,
    sizeBytes: book.sizeBytes,
  }));

  const dedupe = detectDuplicates(candidates);
  const duplicateKeys = new Set(dedupe.duplicates.map((pair) => pair.drop));
  const imported = prepared.filter((book) => !duplicateKeys.has(book.fileName));

  log(
    `\nDuplicates: ${dedupe.duplicates.length}  ·  excluded as literary-only: ${imported.filter((b) => !b.classification.ragEnabled).length}`,
  );

  // --- Artifacts -----------------------------------------------------------
  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceDir: options.sourceDir,
    fileCount: files.length,
    totalBytes: prepared.reduce((sum, book) => sum + book.sizeBytes, 0),
    files: candidates.map((candidate) => ({
      fileName: candidate.key,
      gutenbergId: candidate.gutenbergId,
      title: candidate.title,
      author: candidate.author,
      language: candidate.language,
      sizeBytes: candidate.sizeBytes,
      checksum: candidate.checksum,
      contentHash: candidate.contentHash,
      duplicateOf: dedupe.duplicateOf.get(candidate.key)?.keep ?? null,
      duplicateReason: dedupe.duplicateOf.get(candidate.key)?.reason ?? null,
    })),
    failures,
  };

  /*
   * A dry run writes no artifacts at all.
   *
   * It is an analysis, and the canonical manifest, metadata and validation
   * report describe the last *real* import. Letting a preview overwrite them
   * would leave the committed record claiming no database rows were written
   * while the database was full — the report must describe what happened, not
   * the most recent thing anyone ran.
   */
  if (!dryRun) {
    await writeArtifacts(options.outputDir, prepared, manifest);
  }

  // --- Persist -------------------------------------------------------------
  const rows: BookReportRow[] = [];

  for (const book of imported) {
    const base = {
      fileName: book.fileName,
      title: book.gutenberg.title ?? book.fileName.replace(/\.txt$/i, ''),
      author: book.gutenberg.author ?? 'Unknown',
      language: book.language,
      languageMethod: book.languageMethod,
      languageConfidence: Math.round(book.languageConfidence * 100) / 100,
      publicationYear: book.publicationYear,
      gutenbergId: book.gutenberg.ebookId,
      categories: book.classification.categories,
      quality: book.classification.quality,
      ragEnabled: book.classification.ragEnabled,
      excludedReason: book.classification.excludedReason,
      chunks: book.chunks.length,
      totalTokens: book.chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
      averageChunkTokens:
        book.chunks.length === 0
          ? 0
          : Math.round(
              book.chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0) / book.chunks.length,
            ),
      cleanChars: book.cleanText.length,
      sourceBytes: book.sizeBytes,
      checksum: book.checksum,
      strategy: book.structure.strategy,
      chapters: book.structure.chapterCount,
      sections: book.structure.sectionCount,
      warnings: book.warnings,
    };

    if (dryRun) {
      rows.push({
        ...base,
        documentId: null,
        processingState: 'CHUNKED',
        embeddingState: 'PENDING',
        embeddingModel: null,
      });
      continue;
    }

    const persisted = await persistBook(book, embedMode, embedding, log);
    rows.push({
      ...base,
      documentId: persisted.documentId,
      processingState: persisted.processingState,
      embeddingState: persisted.embeddingState,
      embeddingModel: persisted.embeddingModel,
    });
  }

  // Duplicates are reported too, so the report lists every file discovered.
  for (const book of prepared.filter((entry) => duplicateKeys.has(entry.fileName))) {
    const pair = dedupe.duplicateOf.get(book.fileName);
    rows.push({
      fileName: book.fileName,
      title: book.gutenberg.title ?? book.fileName,
      author: book.gutenberg.author ?? 'Unknown',
      language: book.language,
      languageMethod: book.languageMethod,
      languageConfidence: Math.round(book.languageConfidence * 100) / 100,
      publicationYear: book.publicationYear,
      gutenbergId: book.gutenberg.ebookId,
      categories: book.classification.categories,
      quality: book.classification.quality,
      ragEnabled: false,
      excludedReason: `Duplicate of ${pair?.keep ?? 'another source'} (${pair?.reason ?? 'unknown'})`,
      chunks: 0,
      totalTokens: 0,
      averageChunkTokens: 0,
      cleanChars: book.cleanText.length,
      sourceBytes: book.sizeBytes,
      checksum: book.checksum,
      strategy: book.structure.strategy,
      chapters: book.structure.chapterCount,
      sections: book.structure.sectionCount,
      documentId: null,
      processingState: 'DISCOVERED',
      embeddingState: 'PENDING',
      embeddingModel: null,
      warnings: book.warnings,
    });
  }

  rows.sort((a, b) => a.fileName.localeCompare(b.fileName));

  // --- Summary -------------------------------------------------------------
  const languages: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const qualityCounts: Record<string, number> = {};

  for (const row of rows) {
    languages[row.language] = (languages[row.language] ?? 0) + 1;
    qualityCounts[row.quality] = (qualityCounts[row.quality] ?? 0) + 1;
    for (const category of row.categories) {
      categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
    }
  }

  const indexed = rows.filter((row) => row.chunks > 0);
  const totalChunks = indexed.reduce((sum, row) => sum + row.chunks, 0);
  const totalTokens = indexed.reduce((sum, row) => sum + row.totalTokens, 0);

  const finishedAt = new Date();

  return {
    sourceDir: options.sourceDir,
    outputDir: options.outputDir,
    dryRun,
    embedMode,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    discovered: files.length,
    processed: imported.length,
    failed: failures.length,
    duplicates: dedupe.duplicates,
    excludedLiteraryOnly: rows.filter((row) => !row.ragEnabled && row.chunks > 0).map((row) => row.fileName),
    languages,
    categoryCounts,
    qualityCounts,
    totalCleanChars: prepared.reduce((sum, book) => sum + book.cleanText.length, 0),
    totalSourceBytes: prepared.reduce((sum, book) => sum + book.sizeBytes, 0),
    totalChunks,
    averageChunkTokens: totalChunks === 0 ? 0 : Math.round(totalTokens / totalChunks),
    documentsReadyForRag: rows.filter((row) => row.ragEnabled && row.chunks > 0).length,
    documentsAwaitingEmbeddings: rows.filter((row) => row.embeddingState === 'PENDING' && row.chunks > 0).length,
    suspiciousFiles: rows
      .filter((row) => row.warnings.length > 0)
      .map((row) => ({ fileName: row.fileName, reason: row.warnings.join('; ') })),
    embedding,
    books: rows,
  };
}

export { languageName };
export type { ClassificationEvidence };
