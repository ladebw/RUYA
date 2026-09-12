/**
 * Reference corpus importer.
 *
 *   npm run references:import -- "C:\Users\DELL\Desktop\RUYA-DATA"
 *   npm run references:import -- "C:\path\to\more-books" --embed=provider
 *   npm run references:import -- --dry-run          (analyse, write no rows)
 *
 * Discover → clean → classify → deduplicate → chunk → store → index → report.
 *
 * Nothing in the app is imported statically: the environment has to be loaded
 * before the Prisma client is constructed, and ESM hoists static imports above
 * any code that would do that.
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DEFAULT_SOURCE = 'C:\\Users\\DELL\\Desktop\\RUYA-DATA';

interface Args {
  sourceDir: string;
  outputDir: string;
  dryRun: boolean;
  limit: number | undefined;
  embed: 'none' | 'local' | 'provider';
}

function loadDotEnv(file: string): void {
  if (!existsSync(file)) return;
  for (const rawLine of readFileSync(file, 'utf8').split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;
    const equals = line.indexOf('=');
    if (equals <= 0) continue;
    const key = line.slice(0, equals).trim();
    let value = line.slice(equals + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    // Real environment always wins over the file.
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  let dryRun = false;
  let limit: number | undefined;
  let embed: Args['embed'] = 'none';
  let outputDir = path.join(process.cwd(), 'data', 'references');

  for (const arg of argv) {
    if (arg === '--dry-run' || arg === '--dryRun') dryRun = true;
    else if (arg.startsWith('--limit=')) limit = Number(arg.slice('--limit='.length));
    else if (arg.startsWith('--embed=')) {
      const value = arg.slice('--embed='.length);
      if (value !== 'none' && value !== 'local' && value !== 'provider') {
        throw new Error(`--embed must be none, local or provider (got "${value}")`);
      }
      embed = value;
    } else if (arg.startsWith('--output=')) outputDir = path.resolve(arg.slice('--output='.length));
    else if (!arg.startsWith('--')) positional.push(arg);
  }

  const sourceDir = positional[0] ?? DEFAULT_SOURCE;
  if (!existsSync(sourceDir)) throw new Error(`source directory does not exist: ${sourceDir}`);
  if (limit !== undefined && (!Number.isFinite(limit) || limit <= 0)) {
    throw new Error('--limit must be a positive number');
  }

  return { sourceDir, outputDir, dryRun, limit, embed };
}

async function main(): Promise<void> {
  loadDotEnv(path.join(process.cwd(), '.env'));

  const args = parseArgs(process.argv.slice(2));

  const { runImport } = await import('@/services/references/pipeline');
  const { buildJsonReport, buildMarkdownReport } = await import('@/services/references/report');

  const summary = await runImport({
    sourceDir: args.sourceDir,
    outputDir: args.outputDir,
    dryRun: args.dryRun,
    limit: args.limit,
    embed: args.embed,
    log: (message) => console.info(message),
  });

  const reportsDir = path.join(args.outputDir, 'reports');
  mkdirSync(reportsDir, { recursive: true });

  /*
   * A dry run reports to its own files. The canonical `validation-report.*`
   * describes the last real import and must not be overwritten by a preview —
   * that is how the committed report ended up claiming no database rows were
   * written while the database was full.
   */
  const base = args.dryRun ? 'dry-run-report' : 'validation-report';
  writeFileSync(path.join(reportsDir, `${base}.md`), buildMarkdownReport(summary), 'utf8');
  writeFileSync(path.join(reportsDir, `${base}.json`), buildJsonReport(summary), 'utf8');

  // --- Console summary -----------------------------------------------------
  const rows = summary.books.map((book) => [
    book.title.length > 42 ? `${book.title.slice(0, 39)}…` : book.title,
    book.author.length > 20 ? `${book.author.slice(0, 17)}…` : book.author,
    book.language,
    book.quality,
    book.ragEnabled ? String(book.chunks) : 'excluded',
    book.categories.join(',').slice(0, 34),
  ]);

  console.info('');
  console.info(
    ['title'.padEnd(42), 'author'.padEnd(20), 'lg', 'qual'.padEnd(6), 'chunks'.padEnd(8), 'categories'].join('  '),
  );
  console.info('-'.repeat(130));
  for (const row of rows) {
    console.info(
      [row[0]?.padEnd(42), row[1]?.padEnd(20), row[2]?.padEnd(2), row[3]?.padEnd(6), row[4]?.padEnd(8), row[5]].join('  '),
    );
  }

  console.info('');
  console.info(`Files discovered        : ${summary.discovered}`);
  console.info(`Processed               : ${summary.processed}`);
  console.info(`Failed                  : ${summary.failed}`);
  console.info(`Duplicates              : ${summary.duplicates.length}`);
  console.info(`Excluded (literary only): ${summary.excludedLiteraryOnly.length}`);
  console.info(`Languages               : ${JSON.stringify(summary.languages)}`);
  console.info(`Category counts         : ${JSON.stringify(summary.categoryCounts)}`);
  console.info(`Quality counts          : ${JSON.stringify(summary.qualityCounts)}`);
  console.info(`Clean characters        : ${summary.totalCleanChars.toLocaleString('en-US')}`);
  console.info(`Total chunks            : ${summary.totalChunks.toLocaleString('en-US')}`);
  console.info(`Average chunk tokens    : ${summary.averageChunkTokens}`);
  console.info(`Ready for RAG           : ${summary.documentsReadyForRag}`);
  console.info(`Awaiting embeddings     : ${summary.documentsAwaitingEmbeddings}`);
  console.info(`Suspicious files        : ${summary.suspiciousFiles.length}`);
  console.info('');
  console.info(`Report: ${path.join(reportsDir, `${base}.md`)}`);
  if (summary.dryRun) {
    console.info('Dry run — no database rows and no artifacts were written.');
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
