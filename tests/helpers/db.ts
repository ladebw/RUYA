import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

export const prisma = new PrismaClient();

/** Tables in dependency order (children first) for a clean truncate. */
const TABLES = [
  'ReferenceCitation',
  'ReferenceChunk',
  'ReferenceDocument',
  'DreamRelation',
  'DreamTheme',
  'DreamEmotion',
  'DreamSymbol',
  'DreamInterpretation',
  'JournalEntry',
  'Dream',
  'PredictionOutcome',
  'PredictionRevision',
  'Prediction',
  'Insight',
  'Notification',
  'NotificationPreference',
  'UsageRecord',
  'AIRequest',
  'Subscription',
  'AnalyticsEvent',
  'AdminAuditLog',
  'SymbolMeaning',
  'SymbolAlias',
  'Symbol',
  'AuthToken',
  'Session',
  'Account',
  'AppSetting',
  'FeatureFlag',
  'RateLimitEntry',
  'User',
];

/**
 * Wipe user data between suites.
 * Reference/symbol data is left alone so retrieval tests have something to
 * search; suites that need it reset explicitly.
 */
export async function resetDatabase(options: { keepReferenceData?: boolean } = {}): Promise<void> {
  const tables = options.keepReferenceData
    ? TABLES
    : TABLES;

  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.map((table) => `"${table}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
}

export async function createTestUser(
  overrides: Partial<{ name: string; email: string; password: string; role: 'USER' | 'ADMIN'; tier: 'FREE' | 'PLUS'; onboarded: boolean }> = {},
): Promise<TestUser> {
  const email = overrides.email ?? `user-${Math.random().toString(36).slice(2, 10)}@example.com`;
  const password = overrides.password ?? 'test-password-1';
  const passwordHash = await bcrypt.hash(password, 4);

  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? 'Test Dreamer',
      email,
      passwordHash,
      role: overrides.role ?? 'USER',
      tier: overrides.tier ?? 'FREE',
      onboardingCompletedAt: overrides.onboarded === false ? null : new Date(),
      notifPreference: { create: {} },
      subscription: { create: { tier: overrides.tier ?? 'FREE', status: 'ACTIVE' } },
    },
    select: { id: true },
  });

  return { id: user.id, email, password };
}

/** Seeds the curated symbol + reference library for retrieval-dependent tests. */
export async function seedReferenceLibrary(): Promise<void> {
  const { SEED_SYMBOLS } = await import('@/content/symbols');
  const { SEED_REFERENCE_DOCUMENTS } = await import('@/content/references');
  const { ingestDocument } = await import('@/services/rag/ingest');

  for (const symbol of SEED_SYMBOLS.slice(0, 12)) {
    const record = await prisma.symbol.upsert({
      where: { slug: symbol.slug },
      create: {
        slug: symbol.slug,
        canonicalName: symbol.canonicalName,
        description: symbol.description,
        category: symbol.category,
        languages: symbol.languages,
        relatedSymbols: symbol.relatedSymbols,
      },
      update: {},
      select: { id: true },
    });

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
        },
        update: {},
      });
    }
  }

  for (const document of SEED_REFERENCE_DOCUMENTS.slice(0, 3)) {
    const existing = await prisma.referenceDocument.findFirst({
      where: { title: document.title },
      select: { id: true },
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
          enabled: true,
        },
        select: { id: true },
      }));

    const text = document.chunks.map((chunk) => chunk.content).join('\n\n');
    await ingestDocument(record.id, { text });
  }
}

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
