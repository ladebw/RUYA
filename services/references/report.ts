import { CATEGORY_LABEL, type ReferenceCategory } from '@/services/references/categories';
import type { ImportSummary } from '@/services/references/pipeline';

/**
 * Validation report for a corpus import.
 *
 * Written as both machine-readable JSON and a human-readable Markdown digest so
 * the numbers can be diffed between runs and read without tooling.
 */

function num(value: number): string {
  return value.toLocaleString('en-US');
}

function table(headers: string[], rows: string[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const rule = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((row) => `| ${row.join(' | ')} |`).join('\n');
  return [head, rule, body].join('\n');
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function buildMarkdownReport(summary: ImportSummary): string {
  const lines: string[] = [];

  lines.push('# Reference corpus validation report');
  lines.push('');
  lines.push(`- **Source:** \`${summary.sourceDir}\``);
  lines.push(`- **Artifacts:** \`${summary.outputDir}\``);
  lines.push(`- **Run:** ${summary.startedAt} → ${summary.finishedAt} (${(summary.durationMs / 1000).toFixed(1)}s)`);
  lines.push(`- **Mode:** ${summary.dryRun ? 'dry run — no database writes' : 'import'}`);
  lines.push(
    `- **Embedder:** ${summary.embedding.name} / \`${summary.embedding.model}\`${
      summary.embedding.realProvider ? '' : ' — local hashing embedder, not a semantic model'
    }`,
  );
  lines.push(`- **Embedding mode:** ${summary.embedMode}`);
  lines.push('');

  lines.push('## Totals');
  lines.push('');
  lines.push(table(
    ['Measure', 'Value'],
    [
      ['Files discovered', num(summary.discovered)],
      ['Successfully processed', num(summary.processed)],
      ['Failed', num(summary.failed)],
      ['Duplicates (not indexed twice)', num(summary.duplicates.length)],
      ['Excluded from RAG (literary only)', num(summary.excludedLiteraryOnly.length)],
      ['Source bytes', num(summary.totalSourceBytes)],
      ['Clean characters', num(summary.totalCleanChars)],
      ['Total chunks', num(summary.totalChunks)],
      ['Average chunk size (tokens)', num(summary.averageChunkTokens)],
      ['Documents ready for RAG', num(summary.documentsReadyForRag)],
      ['Documents awaiting embeddings', num(summary.documentsAwaitingEmbeddings)],
    ],
  ));
  lines.push('');

  lines.push('## Languages detected');
  lines.push('');
  lines.push(table(
    ['Language', 'Documents'],
    Object.entries(summary.languages)
      .sort((a, b) => b[1] - a[1])
      .map(([code, count]) => [code, num(count)]),
  ));
  lines.push('');

  lines.push('## Categories');
  lines.push('');
  lines.push(table(
    ['Category', 'Documents'],
    Object.entries(summary.categoryCounts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([category, count]) => [
        `${CATEGORY_LABEL[category as ReferenceCategory] ?? category} (\`${category}\`)`,
        num(count),
      ]),
  ));
  lines.push('');

  lines.push('## Source quality');
  lines.push('');
  lines.push(table(
    ['Quality', 'Documents'],
    Object.entries(summary.qualityCounts)
      .sort()
      .map(([quality, count]) => [quality, num(count)]),
  ));
  lines.push('');

  lines.push('## Books');
  lines.push('');
  lines.push(
    table(
      ['Title', 'Author', 'Lang', 'Categories', 'Quality', 'Chunks', 'RAG', 'State'],
      summary.books.map((book) => [
        escapeCell(book.title.length > 58 ? `${book.title.slice(0, 55)}…` : book.title),
        escapeCell(book.author.length > 24 ? `${book.author.slice(0, 21)}…` : book.author),
        book.language,
        escapeCell(book.categories.join(', ')),
        book.quality,
        book.ragEnabled ? num(book.chunks) : '—',
        book.ragEnabled ? 'yes' : '**no**',
        book.processingState,
      ]),
    ),
  );
  lines.push('');

  if (summary.duplicates.length > 0) {
    lines.push('## Duplicates');
    lines.push('');
    lines.push(table(
      ['Kept', 'Dropped', 'Reason', 'Detail'],
      summary.duplicates.map((pair) => [
        escapeCell(pair.keep),
        escapeCell(pair.drop),
        `\`${pair.reason}\``,
        escapeCell(pair.detail),
      ]),
    ));
    lines.push('');
  }

  if (summary.excludedLiteraryOnly.length > 0) {
    lines.push('## Excluded from the retrieval index');
    lines.push('');
    lines.push(
      'Kept in the library, but not indexed — these carry no reference value and would otherwise pollute retrieval.',
    );
    lines.push('');
    for (const fileName of summary.excludedLiteraryOnly) {
      const book = summary.books.find((row) => row.fileName === fileName);
      lines.push(`- \`${fileName}\` — ${book?.excludedReason ?? 'no reference value'}`);
    }
    lines.push('');
  }

  lines.push('## Suspicious or damaged sources');
  lines.push('');
  if (summary.suspiciousFiles.length === 0) {
    lines.push('None. Every source decoded cleanly and produced text above the floor.');
  } else {
    lines.push(table(
      ['File', 'Observation'],
      summary.suspiciousFiles.map((entry) => [escapeCell(entry.fileName), escapeCell(entry.reason)]),
    ));
  }
  lines.push('');

  lines.push('## Chunking detail');
  lines.push('');
  lines.push(table(
    ['File', 'Strategy', 'Chapters', 'Sections', 'Chunks', 'Avg tokens', 'Clean chars'],
    summary.books
      .filter((book) => book.chunks > 0)
      .map((book) => [
        escapeCell(book.fileName),
        `\`${book.strategy}\``,
        num(book.chapters),
        num(book.sections),
        num(book.chunks),
        num(book.averageChunkTokens),
        num(book.cleanChars),
      ]),
  ));
  lines.push('');

  return `${lines.join('\n')}\n`;
}

export function buildJsonReport(summary: ImportSummary): string {
  return `${JSON.stringify(summary, null, 2)}\n`;
}
