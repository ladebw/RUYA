/**
 * Sample retrieval verification against the real corpus.
 *
 *   npm run references:verify
 *
 * Runs the questions from the ingestion brief through the *actual* retrieval
 * path — the same intent detector, symbol extractor and reranker the product
 * uses — and checks that:
 *
 *   1. relevant sources outrank irrelevant ones,
 *   2. citations point at the right book, with a chapter or section,
 *   3. several books can contribute without attribution being lost,
 *   4. no `literary_only` document ever reaches the results.
 *
 * It fails with a non-zero exit code if any expectation breaks, so it is a real
 * check rather than a demonstration.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface Expectation {
  query: string;
  /** At least one of these titles must appear in the top results. */
  expectTitles?: string[];
  /** None of these titles may appear. */
  forbidTitles?: string[];
}

const QUERIES: Expectation[] = [
  { query: 'What does dreaming about teeth falling out mean?', expectTitles: ['Ten Thousand Dreams', 'Golden Wheel', 'Witches'] },
  { query: 'What does a snake in a dream symbolize?', expectTitles: ['Ten Thousand Dreams', 'Golden Wheel', 'Witches', 'Fortunes and dreams'] },
  { query: 'What do historical fortune-telling books say about dreams?', expectTitles: ['Fortune', 'Dream'] },
  { query: 'What is a premonition?', expectTitles: ['Secret of Dreams', 'Interpretation of Dreams', 'Fortunes'] },
  { query: 'What are omens?', expectTitles: ['Fortune', 'Dream', 'Celtic'] },
  { query: 'I dreamed of water and a river', expectTitles: ['Ten Thousand Dreams', 'Golden Wheel', 'Witches', 'Traumdeutung', 'Interpretation of Dreams'] },
  { query: 'What does it mean to dream of a wedding?', expectTitles: ['Ten Thousand Dreams', 'Golden Wheel'] },
  // Fiction must never surface, whatever the query.
  {
    query: 'A drama set in San Francisco about a heart line',
    forbidTitles: ['Heart Line', 'Junior Classics', 'Silver Domino'],
  },
];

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

async function main(): Promise<void> {
  loadDotEnv(path.join(process.cwd(), '.env'));

  const { prisma } = await import('@/db/client');
  const { extractDreamEntities } = await import('@/services/symbols/extractor');
  const { detectIntent } = await import('@/services/reading/intent');
  const { retrievePassages, formatEvidence } = await import('@/services/rag/retrieval');

  const literary = await prisma.referenceDocument.findMany({
    where: { categories: { has: 'literary_only' } },
    select: { id: true, title: true, enabled: true, chunkCount: true },
  });

  console.info('Documents excluded from retrieval:');
  for (const document of literary) {
    console.info(
      `  - ${document.title}  (enabled: ${document.enabled}, chunks: ${document.chunkCount})`,
    );
  }
  console.info('');

  let failures = 0;
  const forbidden = new Set(literary.map((document) => document.title));

  for (const expectation of QUERIES) {
    const intent = detectIntent(expectation.query);
    const extraction = extractDreamEntities(expectation.query);

    const passages = await retrievePassages(
      {
        text: expectation.query,
        extraction,
        topic: intent.topic,
      },
      { topK: 6 },
    );

    console.info(`Q: ${expectation.query}`);
    console.info(
      `   intent=${intent.topic}  symbols=[${extraction.symbols.map((s) => s.slug).join(', ') || 'none'}]  passages=${passages.length}`,
    );

    if (passages.length === 0) {
      console.info('   !! no passages returned');
      failures += 1;
      console.info('');
      continue;
    }

    const distinctDocuments = new Set(passages.map((passage) => passage.documentId)).size;
    const titled = passages.map((passage) => passage.title);

    passages.forEach((passage, index) => {
      const location = [passage.chapter, passage.section].filter(Boolean).join(' · ');
      const attribution = location ? ` — ${location}` : ' — (no chapter or section)';
      console.info(
        `   ${index + 1}. ${passage.score.toFixed(4)}  ${passage.title} / ${passage.author}${attribution}`,
      );
      console.info(
        `        lex=${passage.lexicalScore} sym=${passage.symbolOverlap} vec=${passage.vectorScore} embed=${passage.hasEmbedding} src=${passage.source ?? '—'}`,
      );
    });

    // 1. Citation integrity: passages must be attributable. Front matter before
    //    the first heading legitimately has no chapter, so a small proportion
    //    is tolerated rather than treated as a failure.
    const missingLocation = passages.filter(
      (passage) => !passage.chapter && !passage.section,
    ).length;
    if (missingLocation / passages.length > 0.2) {
      console.info(
        `   !! ${missingLocation}/${passages.length} passages carry no chapter or section`,
      );
      failures += 1;
    }
    const literaryHit = passages.filter((passage) => forbidden.has(passage.title));
    if (literaryHit.length > 0) {
      console.info(`   !! literary-only source surfaced: ${literaryHit.map((p) => p.title).join(', ')}`);
      failures += 1;
    }

    // 2. Relevance: an expected reference work must be present.
    if (expectation.expectTitles && expectation.expectTitles.length > 0) {
      const matched = expectation.expectTitles.some((needle) =>
        titled.some((title) => title.toLowerCase().includes(needle.toLowerCase())),
      );
      if (!matched) {
        console.info(
          `   !! none of the expected sources appeared (looked for: ${expectation.expectTitles.join(' | ')})`,
        );
        failures += 1;
      }
    }

    // 3. Attribution survives across several books. A narrow query can
    //    legitimately be answered from one source, so this only applies once
    //    enough passages came back for a second source to be expected.
    if (passages.length >= 4 && distinctDocuments < 2) {
      console.info(`   !! ${passages.length} passages but only ${distinctDocuments} distinct source(s)`);
      failures += 1;
    }

    console.info(
      `   → ${passages.length} passages from ${distinctDocuments} distinct source(s)`,
    );
    console.info('');
  }

  // 4. The evidence block the model actually receives.
  const sample = QUERIES[0];
  if (sample) {
    const intent = detectIntent(sample.query);
    const passages = await retrievePassages(
      { text: sample.query, extraction: extractDreamEntities(sample.query), topic: intent.topic },
      { topK: 3 },
    );
    const evidence = formatEvidence(passages);
    console.info('Evidence block handed to the model (truncated):');
    console.info(evidence.slice(0, 900));
    console.info('');
    if (/\[1\]/.test(evidence) && /Project Gutenberg/.test(evidence)) {
      console.info('Attribution present in evidence block: yes');
    } else {
      console.info('!! evidence block is missing attribution');
      failures += 1;
    }
  }

  console.info('');
  if (failures === 0) {
    console.info('All retrieval expectations passed.');
  } else {
    console.info(`${failures} retrieval expectation(s) FAILED.`);
    process.exitCode = 1;
  }

  await prisma.$disconnect();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
