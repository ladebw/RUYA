/**
 * RUYA database seed.
 *
 * Three tiers of seeding, deliberately separated:
 *
 *   1. Reference data  — symbols, meanings, the curated reference library,
 *                        feature flags and default settings. Always seeded;
 *                        this is content, not mock data.
 *   2. Development     — the admin account (walid@gmail.com / 123456) plus
 *                        synthetic demo users and dreams. Seeded ONLY when
 *                        NODE_ENV !== 'production' AND ALLOW_DEV_SEED is true.
 *   3. Production      — an administrator is created only from explicit
 *                        SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD variables.
 *                        The weak development credentials are never used.
 *
 * Run with: npm run db:seed
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

import { SEED_SYMBOLS } from '../content/symbols/index';
import { SEED_REFERENCE_DOCUMENTS } from '../content/references/index';

const prisma = new PrismaClient();

const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  allowDevSeed: (process.env.ALLOW_DEV_SEED ?? 'false') === 'true',
  devAdminEmail: process.env.DEV_ADMIN_EMAIL ?? 'walid@gmail.com',
  devAdminPassword: process.env.DEV_ADMIN_PASSWORD ?? '123456',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL ?? '',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD ?? '',
};

function log(message: string): void {
  console.info(`[seed] ${message}`);
}

// ---------------------------------------------------------------------------
// 1 — Symbols
// ---------------------------------------------------------------------------

async function seedSymbols(): Promise<Map<string, string>> {
  const slugToId = new Map<string, string>();
  let meanings = 0;

  for (const symbol of SEED_SYMBOLS) {
    const record = await prisma.symbol.upsert({
      where: { slug: symbol.slug },
      create: {
        slug: symbol.slug,
        canonicalName: symbol.canonicalName,
        description: symbol.description,
        category: symbol.category,
        languages: symbol.languages,
        relatedSymbols: symbol.relatedSymbols,
        isCurated: true,
      },
      update: {
        canonicalName: symbol.canonicalName,
        description: symbol.description,
        category: symbol.category,
        languages: symbol.languages,
        relatedSymbols: symbol.relatedSymbols,
      },
      select: { id: true },
    });

    slugToId.set(symbol.slug, record.id);

    // Aliases are global (one row per alias string), so dedupe first.
    const aliases = Array.from(
      new Set(symbol.aliases.map((alias) => alias.trim().toLowerCase()).filter(Boolean)),
    );

    await prisma.symbolAlias.deleteMany({ where: { symbolId: record.id } });
    if (aliases.length > 0) {
      await prisma.symbolAlias.createMany({
        data: aliases.map((alias) => ({ symbolId: record.id, alias })),
        skipDuplicates: true,
      });
    }

    for (const meaning of symbol.meanings) {
      await prisma.symbolMeaning.upsert({
        where: {
          symbolId_tradition_locale: {
            symbolId: record.id,
            tradition: meaning.tradition,
            locale: 'en',
          },
        },
        create: {
          symbolId: record.id,
          tradition: meaning.tradition,
          locale: 'en',
          meaning: meaning.meaning,
          positiveThemes: meaning.positiveThemes,
          negativeThemes: meaning.negativeThemes,
          contextRules: meaning.contextRules,
          referenceIds: [],
        },
        update: {
          meaning: meaning.meaning,
          positiveThemes: meaning.positiveThemes,
          negativeThemes: meaning.negativeThemes,
          contextRules: meaning.contextRules,
        },
      });
      meanings += 1;
    }
  }

  log(`symbols: ${SEED_SYMBOLS.length} upserted, ${meanings} meanings`);
  return slugToId;
}

// ---------------------------------------------------------------------------
// 2 — Reference library
// ---------------------------------------------------------------------------

/**
 * Ingestion is implemented in `services/rag/ingest.ts`, which is TypeScript
 * using path aliases. The seed runs under `tsx`, which resolves tsconfig paths,
 * so it can import the service directly and keep one ingestion implementation.
 */
async function seedReferences(): Promise<void> {
  const { ingestDocument } = await import('../services/rag/ingest');
  const { detectStructure, chunkStructuredDocument } = await import(
    '../services/references/structure'
  );

  for (const document of SEED_REFERENCE_DOCUMENTS) {
    const existing = await prisma.referenceDocument.findFirst({
      where: { title: document.title },
      select: { id: true, processingState: true, chunkCount: true },
    });

    const record =
      existing ??
      (await prisma.referenceDocument.create({
        data: {
          title: document.title,
          author: document.author,
          publicationYear: document.publicationYear,
          tradition: document.tradition,
          language: document.language,
          copyrightStatus: document.copyrightStatus,
          license: document.license,
          source: document.source,
          description: document.description,
          categories: ['dream_interpretation', 'symbolism'],
          quality: 'MEDIUM',
          enabled: true,
          processingState: 'UPLOADED',
        },
        select: { id: true, processingState: true, chunkCount: true },
      }));

    // Re-ingest when the document has no chunks yet, so the seed is idempotent
    // but still repairs a half-finished import.
    if (record.chunkCount === 0 || record.processingState !== 'READY') {
      const text = document.chunks
        .map((chunk) =>
          [
            chunk.chapter ? `# ${chunk.chapter}` : '',
            chunk.section ? `## ${chunk.section}` : '',
            chunk.content,
          ]
            .filter(Boolean)
            .join('\n'),
        )
        .join('\n\n');

      /*
       * Chunked through the same structure-aware path as the imported corpus,
       * rather than the flat splitter. These summaries carry real chapter and
       * section labels, and routing them through the splitter used to bury
       * those labels inside the passage text — so a citation from RUYA's own
       * library could not say where it came from.
       */
      const chunks = chunkStructuredDocument(detectStructure(text));
      const result = await ingestDocument(record.id, { text, chunks });
      log(`reference "${document.title}": ${result.state} (${result.chunkCount} chunks)`);
    }
  }
}

// ---------------------------------------------------------------------------
// 3 — Feature flags and settings
// ---------------------------------------------------------------------------

async function seedPlatformConfig(): Promise<void> {
  const { defaultFeatureFlags, SETTING_DEFAULTS } = await import('../services/admin/settings');

  for (const flag of defaultFeatureFlags()) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      create: { key: flag.key, enabled: flag.enabled, description: flag.description },
      update: { description: flag.description },
    });
  }

  for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: value as never },
      update: {},
    });
  }

  log(`platform config: ${defaultFeatureFlags().length} flags, settings defaults written`);
}

// ---------------------------------------------------------------------------
// 4 — Accounts
// ---------------------------------------------------------------------------

interface SeedUserInput {
  name: string;
  email: string;
  password: string;
  role: 'USER' | 'ADMIN';
  locale?: string;
  tier?: 'FREE' | 'PLUS';
  onboarded?: boolean;
}

async function upsertUser(input: SeedUserInput): Promise<string> {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const email = input.email.toLowerCase();

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      name: input.name,
      email,
      passwordHash,
      role: input.role,
      locale: input.locale ?? 'en',
      tier: input.tier ?? 'FREE',
      emailVerified: new Date(),
      onboardingCompletedAt: input.onboarded === false ? null : new Date(),
      onboardingStep: input.onboarded === false ? 1 : 7,
      notifPreference: { create: {} },
      subscription: { create: { tier: input.tier ?? 'FREE', status: 'ACTIVE' } },
    },
    update: {
      name: input.name,
      passwordHash,
      role: input.role,
    },
    select: { id: true },
  });

  // Guarantee the dependent rows exist even for pre-existing accounts.
  await prisma.notificationPreference.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  });
  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: { userId: user.id, tier: input.tier ?? 'FREE', status: 'ACTIVE' },
    update: {},
  });

  return user.id;
}

async function seedAdmin(): Promise<void> {
  const isProduction = env.nodeEnv === 'production';

  if (isProduction) {
    if (!env.seedAdminEmail || !env.seedAdminPassword) {
      log('production: SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD not set — no admin created');
      return;
    }

    if (env.seedAdminPassword.length < 12) {
      throw new Error(
        'SEED_ADMIN_PASSWORD must be at least 12 characters in production. The development password is never used here.',
      );
    }

    await upsertUser({
      name: 'Administrator',
      email: env.seedAdminEmail,
      password: env.seedAdminPassword,
      role: 'ADMIN',
      tier: 'PLUS',
    });

    log(`production admin ensured for ${env.seedAdminEmail}`);
    return;
  }

  if (!env.allowDevSeed) {
    log('development admin skipped: ALLOW_DEV_SEED is not true');
    return;
  }

  await upsertUser({
    name: 'Walid',
    email: env.devAdminEmail,
    password: env.devAdminPassword,
    role: 'ADMIN',
    tier: 'PLUS',
  });

  log(
    `development admin seeded: ${env.devAdminEmail} (password "${env.devAdminPassword}") — LOCAL DEVELOPMENT ONLY`,
  );
}

// ---------------------------------------------------------------------------
// 5 — Demo content (development only)
// ---------------------------------------------------------------------------

const DEMO_DREAMS: Array<{ title: string; content: string; daysAgo: number; factors?: string[] }> = [
  {
    title: 'The house with the unlocked door',
    daysAgo: 2,
    content:
      'I was standing in a house that was not mine but felt familiar. The rooms were larger than they should have been, and there was water on the floor in the hallway, shallow and calm. A door at the end was unlocked. I felt curious rather than afraid, and I remember thinking I should not be here. Just before I woke up I opened the door and saw a garden in the rain.',
  },
  {
    title: 'Water rising in the street',
    daysAgo: 6,
    content:
      'The street outside my childhood home was flooding. I was anxious and kept moving things upstairs. My mother was there telling me it would be fine. The water was dark and rising slowly, and I could not find the number 7 on any of the doors.',
  },
  {
    title: 'Flying over the city at dusk',
    daysAgo: 11,
    content:
      'I was flying, not falling, above a city I did not recognise. It was effortless at first and then I had to work to stay up. I felt a strange mix of joy and relief. Below me there was a river and a bridge and people I could not see clearly.',
  },
  {
    title: 'The examination I had not studied for',
    daysAgo: 16,
    content:
      'I was back at school, in an exam I had not prepared for. My teeth felt loose. The teacher was someone I worked with now. I was embarrassed and could not speak. When I tried to write, the pen would not work.',
  },
  {
    title: 'A snake in the garden',
    daysAgo: 24,
    content:
      'There was a snake in the garden, coiled and calm. I was frightened at first and then curious. It did not strike. I watched it for a long time and it shed its skin, and I felt oddly relieved.',
  },
  {
    title: 'Losing the keys',
    daysAgo: 31,
    content:
      'I had lost my keys and could not get into my own house. It was dark. I searched my pockets over and over. A stranger offered to help and I did not trust them.',
  },
  {
    title: 'The wedding I did not remember agreeing to',
    daysAgo: 40,
    content:
      'I was at a wedding, apparently my own, and I could not remember agreeing to it. Everyone was happy. I felt trapped and then, strangely, calm about it. I was wearing gold and I kept looking for a mirror.',
  },
  {
    title: 'Underwater, breathing normally',
    daysAgo: 52,
    content:
      'I was swimming deep underwater and could breathe without difficulty. It was peaceful. I could see light above me but I did not want to go up yet. When I finally surfaced, the sky was full of birds.',
  },
];

async function seedDemoData(symbolIds: Map<string, string>): Promise<void> {
  if (env.nodeEnv === 'production' || !env.allowDevSeed) {
    log('demo content skipped (production or ALLOW_DEV_SEED disabled)');
    return;
  }

  const { createDreamWithEntities } = await import('../services/dreams/service');
  const { synthesizeInterpretation } = await import('../services/interpretation/heuristic');
  const { extractDreamEntities } = await import('../services/symbols/extractor');
  const { loadSymbolMeanings } = await import('../services/symbols/meanings');
  const { getTaxonomyIndex } = await import('../services/symbols/taxonomy');

  const demoUsers: Array<{
    name: string;
    email: string;
    locale: string;
    tier: 'FREE' | 'PLUS';
    /** Each demo account gets its own dreams, so they never look like copies. */
    dreams: Array<{ title: string; content: string; daysAgo: number }>;
  }> = [
    {
      name: 'Amira Haddad',
      email: 'amira@example.com',
      locale: 'ar',
      tier: 'PLUS',
      dreams: [
        DEMO_DREAMS[0]!,
        DEMO_DREAMS[1]!,
        DEMO_DREAMS[4]!,
        DEMO_DREAMS[6]!,
        {
          title: 'The old quarter at night',
          daysAgo: 9,
          content:
            'I was walking through the old quarter of a city I half recognised. The streets were narrow and lit by lamps. I was looking for a specific door and I knew I would recognise it when I saw it. I felt calm rather than lost.',
        },
        {
          title: 'A well in the courtyard',
          daysAgo: 33,
          content:
            'There was a well in the middle of a courtyard and the water in it was perfectly still. My grandmother was drawing from it. I was curious about how deep it went and I leaned over to look.',
        },
      ],
    },
    {
      name: 'Camille Laurent',
      email: 'camille@example.com',
      locale: 'fr',
      tier: 'FREE',
      dreams: [
        DEMO_DREAMS[2]!,
        DEMO_DREAMS[3]!,
        DEMO_DREAMS[7]!,
        {
          title: 'The train that would not stop',
          daysAgo: 13,
          content:
            'I was on a train that kept passing stations without stopping. I was anxious at first and then resigned. A woman opposite me was reading and did not look up. I wanted to ask her where we were going.',
        },
        {
          title: 'Repainting the hallway',
          daysAgo: 45,
          content:
            'I was repainting the hallway of my flat in a colour I had not chosen. My hands were steady and the work was satisfying. When I finished, the room was larger than before and I felt relieved.',
        },
      ],
    },
    {
      name: 'Jonas Weber',
      email: 'jonas@example.com',
      locale: 'en',
      tier: 'FREE',
      dreams: [
        DEMO_DREAMS[5]!,
        DEMO_DREAMS[3]!,
        DEMO_DREAMS[4]!,
        {
          title: 'The bridge in the fog',
          daysAgo: 18,
          content:
            'I was crossing a bridge I could only partly see because of the fog. I could hear water underneath. I kept checking that the railing was solid. I was afraid but I kept walking.',
        },
        {
          title: 'A dog waiting at the gate',
          daysAgo: 27,
          content:
            'A dog was waiting at a gate that I could not open. It did not bark and it did not leave. I felt guilty, though I could not say why, and I woke up with that feeling still there.',
        },
      ],
    },
  ];

  const index = getTaxonomyIndex();

  for (const demo of demoUsers) {
    const userId = await upsertUser({
      name: demo.name,
      email: demo.email,
      password: 'demo-password-1',
      role: 'USER',
      locale: demo.locale,
      tier: demo.tier,
    });

    const existing = await prisma.dream.count({ where: { userId } });
    if (existing > 0) {
      log(`demo user ${demo.email} already has ${existing} dreams — skipping`);
      continue;
    }

    for (const dream of demo.dreams) {
      const dreamDate = new Date();
      dreamDate.setDate(dreamDate.getDate() - dream.daysAgo);

      const { dream: created } = await createDreamWithEntities(userId, {
        title: dream.title,
        content: dream.content,
        dreamDate,
        style: 'BALANCED',
      });

      const extraction = extractDreamEntities(dream.content, { index });
      const meanings = await loadSymbolMeanings(
        extraction.symbols.map((symbol) => symbol.slug),
        demo.locale,
      );

      // Demo interpretations use the deterministic local engine: no network
      // calls, reproducible content, and the same code path as production
      // when no model provider is configured.
      const output = synthesizeInterpretation({
        dreamText: dream.content,
        style: 'BALANCED',
        extraction,
        passages: [],
        meanings,
      });

      await prisma.dreamInterpretation.create({
        data: {
          dreamId: created.id,
          userId,
          style: 'BALANCED',
          status: 'READY',
          title: output.title,
          summary: output.reading.split(/\n{2,}/u)[0]?.trim().slice(0, 320) ?? output.reading,
          overall: output.reading,
          detectedPeople: extraction.people.slice(0, 6),
          detectedPlaces: extraction.places.slice(0, 6),
          themes: output.themes,
          symbolReadings: output.standOut.map((item) => ({
            name: item.label,
            context: '',
            meaning: item.note,
            traditions: [],
            sources: [],
          })) as unknown as Prisma.InputJsonValue,
          gentlePerspective: output.gentlePerspective || null,
          reflectionQuestions: [],
          disclaimers: output.disclaimers,
          confidence: output.confidence,
          provider: 'MOCK',
          model: 'ruya-local-synthesis',
        },
      });
    }

    // A couple of predictions and journal entries so those screens are not bare.
    await prisma.prediction.createMany({
      data: [
        {
          userId,
          statement: 'I will hear back about the application before the end of the month.',
          category: 'work',
          confidence: 60,
          targetDate: new Date(Date.now() + 21 * 86_400_000),
        },
        {
          userId,
          statement: 'The situation with my brother will settle on its own.',
          category: 'family',
          confidence: 35,
          targetDate: new Date(Date.now() - 14 * 86_400_000),
          outcome: 'PARTIALLY_ACCURATE',
          outcomeNote: 'It improved but did not resolve.',
        },
        {
          userId,
          statement: 'I will not move house this year.',
          category: 'general',
          confidence: 70,
          targetDate: new Date(Date.now() - 60 * 86_400_000),
          outcome: 'ACCURATE',
        },
      ],
      skipDuplicates: true,
    });

    await prisma.journalEntry.createMany({
      data: [
        {
          userId,
          kind: 'INTUITION',
          title: 'A feeling about the meeting',
          content:
            'I had a strong sense before the meeting that the second half would matter more than the first. It did, though not in the way I expected.',
        },
        {
          userId,
          kind: 'SYNCHRONICITY',
          title: 'The same word three times',
          content:
            'The word "threshold" came up three times in one day, in a book, in a conversation, and in a dream. I noticed it and did not draw a conclusion.',
        },
      ],
    });

    log(`demo user ${demo.email} seeded with ${demo.dreams.length} dreams`);
  }

  void symbolIds;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  log(`starting seed (NODE_ENV=${env.nodeEnv})`);

  const symbolIds = await seedSymbols();
  await seedReferences();
  await seedPlatformConfig();
  await seedAdmin();
  await seedDemoData(symbolIds);

  log('seed complete');
}

main()
  .catch((error) => {
    console.error('[seed] failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
