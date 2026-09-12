/**
 * Compute embeddings for reference chunks that are waiting for them.
 *
 *   npm run references:reindex                  # use the configured provider
 *   npm run references:reindex -- --local       # dev/test: the local hashing embedder
 *   npm run references:reindex -- --document <id> --force
 *
 * RUYA never writes placeholder vectors. A chunk either has a vector from a
 * named model or it has none, and the embedding state on its document says
 * which. This is why the command refuses to run silently against the local
 * hashing embedder: those vectors are real but not semantic, and recording them
 * as `ready` without saying so would misrepresent retrieval quality.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface Args {
  local: boolean;
  force: boolean;
  documentId: string | null;
  batchSize: number;
  limit: number | null;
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
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function parseArgs(argv: string[]): Args {
  let local = false;
  let force = false;
  let documentId: string | null = null;
  let batchSize = 32;
  let limit: number | null = null;

  for (const arg of argv) {
    if (arg === '--local') local = true;
    else if (arg === '--force') force = true;
    else if (arg.startsWith('--document=')) documentId = arg.slice('--document='.length);
    else if (arg.startsWith('--batch=')) batchSize = Number(arg.slice('--batch='.length));
    else if (arg.startsWith('--limit=')) limit = Number(arg.slice('--limit='.length));
  }

  return { local, force, documentId, batchSize, limit };
}

async function main(): Promise<void> {
  loadDotEnv(path.join(process.cwd(), '.env'));
  const args = parseArgs(process.argv.slice(2));

  const { prisma } = await import('@/db/client');
  const { getEmbeddingProvider } = await import('@/services/ai');

  const provider = getEmbeddingProvider();
  const isLocal = provider.name === 'MOCK';
  const shouldEmbed = !isLocal || args.local;

  console.info(`Embedder: ${provider.name} / ${provider.model}`);

  if (!shouldEmbed) {
    console.info('');
    console.info('Skipping embedding: no production embedding provider is configured, so this');
    console.info('would fall back to the local hashing embedder. Its vectors are deterministic');
    console.info('but not semantic, and marking documents "ready" on them would overstate');
    console.info('retrieval quality.');
    console.info('');
    console.info('Either set EMBEDDING_PROVIDER and the matching API key, or run:');
    console.info('  npm run references:reindex -- --local');
    console.info('to embed with the local model for development. The model name is recorded,');
    console.info('so /admin/references always shows which vectors a document actually has.');
    console.info('');
    console.info('Document state is still reconciled below.');
  }

  // Local hashing is 256-dimensional; a real provider reports its own size.
  const where = {
    ...(args.documentId ? { documentId: args.documentId } : {}),
    ...(args.force ? {} : { embeddingModel: null }),
  };

  let done = 0;

  if (shouldEmbed) {
    const total = await prisma.referenceChunk.count({ where });
    console.info(`Chunks awaiting embeddings: ${total}`);

    if (total > 0) {
      const target = args.limit === null ? total : Math.min(total, args.limit);

      while (done < target) {
        const batch = await prisma.referenceChunk.findMany({
          where,
          select: { id: true, content: true, documentId: true },
          take: Math.min(args.batchSize, target - done),
          orderBy: { id: 'asc' },
        });
        if (batch.length === 0) break;

        const result = await provider.embed({ texts: batch.map((chunk) => chunk.content) });

        await prisma.$transaction(
          batch.map((chunk, index) =>
            prisma.referenceChunk.update({
              where: { id: chunk.id },
              data: {
                embedding: result.vectors[index] ?? [],
                embeddingModel: result.model,
              },
            }),
          ),
        );

        done += batch.length;
        console.info(`  embedded ${done}/${target}`);
        if (args.limit !== null && done >= args.limit) break;
      }
    }
  }

  /*
   * Reconcile document state from the chunks themselves, unconditionally.
   *
   * This also repairs documents embedded before the embedding-state columns
   * existed, whose vectors are present but whose recorded state still said
   * "pending" — the state must describe the chunks, not the history.
   */
  const documents = await prisma.referenceDocument.findMany({
    where: args.documentId ? { id: args.documentId } : { chunkCount: { gt: 0 } },
    select: { id: true, title: true },
  });

  for (const document of documents) {
    const [chunkTotal, embeddedTotal] = await Promise.all([
      prisma.referenceChunk.count({ where: { documentId: document.id } }),
      prisma.referenceChunk.count({
        where: { documentId: document.id, embeddingModel: { not: null } },
      }),
    ]);

    const complete = chunkTotal > 0 && embeddedTotal === chunkTotal;

    // The model name is read back from the chunks so a document embedded with
    // one model is never relabelled with another.
    const models = complete
      ? await prisma.referenceChunk.findMany({
          where: { documentId: document.id },
          select: { embeddingModel: true },
          distinct: ['embeddingModel'],
          take: 1,
        })
      : [];

    await prisma.referenceDocument.update({
      where: { id: document.id },
      data: {
        embeddingState: complete ? 'COMPLETE' : 'PENDING',
        embeddingModel: models[0]?.embeddingModel ?? null,
        processingState: complete ? 'READY' : 'EMBEDDING_PENDING',
      },
    });
  }

  const [ready, pending] = await Promise.all([
    prisma.referenceDocument.count({ where: { embeddingState: 'COMPLETE' } }),
    prisma.referenceDocument.count({ where: { embeddingState: 'PENDING', chunkCount: { gt: 0 } } }),
  ]);

  console.info('');
  console.info(`Embedded chunks          : ${done}`);
  console.info(`Documents fully embedded : ${ready}`);
  console.info(`Documents still pending  : ${pending}`);
  console.info(`Model recorded           : ${provider.model}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
