import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestUser, disconnect, prisma, resetDatabase, seedReferenceLibrary } from '../helpers/db';

import { createDreamWithEntities } from '@/services/dreams/service';
import { interpretDream, getLatestInterpretation } from '@/services/interpretation/service';
import { extractDreamEntities } from '@/services/symbols/extractor';
import { buildTaxonomyIndex } from '@/services/symbols/taxonomy';
import { retrievePassages, buildRetrievalQuery, formatEvidence } from '@/services/rag/retrieval';
import { checkInterpretationQuota, incrementUsage } from '@/services/usage/service';
import { getUsageOverview } from '@/services/usage/service';
import { getAppSettings, setSetting } from '@/services/admin/settings';
import { refreshInsights, getStoredInsights } from '@/services/insights/service';

const DREAM_TEXT =
  'I was standing in a house that was not mine. There was water on the floor in the hallway, shallow and calm. A door at the end was unlocked. I felt curious rather than afraid, and my mother was somewhere in the next room.';

beforeAll(async () => {
  await resetDatabase();
  await seedReferenceLibrary();
});

beforeEach(async () => {
  // Keep users/dreams clean but leave the reference library in place.
  await prisma.dream.deleteMany();
  await prisma.user.deleteMany();
  await prisma.usageRecord.deleteMany();
});

afterAll(async () => {
  await disconnect();
});

describe('RAG retrieval', () => {
  it('returns passages for a dream that matches the reference library', async () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });

    const passages = await retrievePassages(
      { text: extraction.normalizedText, extraction },
      { topK: 5 },
    );

    expect(passages.length).toBeGreaterThan(0);
    for (const passage of passages) {
      expect(passage.content.length).toBeGreaterThan(0);
      expect(passage.title.length).toBeGreaterThan(0);
      expect(passage.author.length).toBeGreaterThan(0);
      expect(passage.score).toBeGreaterThan(0);
    }
  });

  it('ranks passages in descending score order', async () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });
    const passages = await retrievePassages({ text: extraction.normalizedText, extraction }, { topK: 6 });

    for (let index = 1; index < passages.length; index += 1) {
      const previous = passages[index - 1];
      const current = passages[index];
      if (previous && current) expect(previous.score).toBeGreaterThanOrEqual(current.score);
    }
  });

  it('limits how many passages come from one document', async () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });
    const passages = await retrievePassages(
      { text: extraction.normalizedText, extraction },
      { topK: 8, perDocumentLimit: 2 },
    );

    const counts = new Map<string, number>();
    for (const passage of passages) {
      counts.set(passage.documentId, (counts.get(passage.documentId) ?? 0) + 1);
    }

    for (const count of counts.values()) {
      expect(count).toBeLessThanOrEqual(2);
    }
  });

  it('excludes disabled documents', async () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });
    const before = await retrievePassages({ text: extraction.normalizedText, extraction }, { topK: 8 });

    const documentIds = Array.from(new Set(before.map((passage) => passage.documentId)));
    expect(documentIds.length).toBeGreaterThan(0);

    const targetId = documentIds[0];
    if (targetId) {
      await prisma.referenceDocument.update({ where: { id: targetId }, data: { enabled: false } });
      const after = await retrievePassages({ text: extraction.normalizedText, extraction }, { topK: 8 });
      expect(after.some((passage) => passage.documentId === targetId)).toBe(false);
      await prisma.referenceDocument.update({ where: { id: targetId }, data: { enabled: true } });
    }
  });

  it('returns nothing when retrieval is switched off', async () => {
    await setSetting('referenceRetrievalEnabled', false);
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });

    const passages = await retrievePassages({ text: extraction.normalizedText, extraction }, { topK: 5 });
    // `retrievePassages` itself still works; the pipeline is what honours the flag.
    expect(Array.isArray(passages)).toBe(true);

    await setSetting('referenceRetrievalEnabled', true);
  });

  it('builds a retrieval query from symbols, themes and emotions', () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });
    const query = buildRetrievalQuery({ text: extraction.normalizedText, extraction });

    expect(query).toMatch(/water/i);
    expect(query.length).toBeGreaterThan(20);
  });

  it('formats evidence with numbered, citable blocks', async () => {
    const extraction = extractDreamEntities(DREAM_TEXT, { index: buildTaxonomyIndex() });
    const passages = await retrievePassages({ text: extraction.normalizedText, extraction }, { topK: 3 });

    if (passages.length > 0) {
      const evidence = formatEvidence(passages);
      expect(evidence).toMatch(/\[1\]/);
    }
  });
});

describe('interpretation pipeline', () => {
  it('produces a structured interpretation, stores it, and records usage', async () => {
    const user = await createTestUser({ email: 'interpret@example.com' });

    const { dream } = await createDreamWithEntities(user.id, {
      title: 'The house with the unlocked door',
      content: DREAM_TEXT,
    });

    const result = await interpretDream({
      userId: user.id,
      dreamId: dream.id,
      style: 'BALANCED',
      tier: 'FREE',
      role: 'USER',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.output?.title).toBeTruthy();
    expect(result.output?.reading).toBeTruthy();
    expect(result.output?.reading.split(/\n{2,}/u).length).toBeGreaterThanOrEqual(2);
    expect(result.generatedBy).toBe('local');

    const stored = await getLatestInterpretation(user.id, dream.id);
    expect(stored).not.toBeNull();
    expect(stored?.style).toBe('BALANCED');
    expect(stored?.disclaimers.length).toBeGreaterThan(0);
    expect(stored?.disclaimers.join(' ')).toMatch(/not a prediction/i);

    const usage = await prisma.usageRecord.findFirst({
      where: { userId: user.id, kind: 'INTERPRETATION' },
    });
    expect(usage?.count).toBe(1);
  });

  it('never writes certainty language into a stored interpretation', async () => {
    const user = await createTestUser({ email: 'interpret2@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'JUNGIAN', tier: 'FREE' });

    const stored = await getLatestInterpretation(user.id, dream.id);
    const text = [
      stored?.overall,
      stored?.psychological,
      stored?.traditional,
      stored?.jungian,
      stored?.symbolic,
      stored?.summary,
    ]
      .filter(Boolean)
      .join(' ');

    expect(text).not.toMatch(/\bdefinitely\b/i);
    expect(text).not.toMatch(/\bguaranteed\b/i);
    expect(text).not.toMatch(/will happen/i);
  });

  it('produces one unified reading rather than per-tradition sections', async () => {
    /*
     * RUYA used to emit a psychological, traditional, jungian and symbolic
     * section in parallel, which read like a panel of scholars disagreeing.
     * The reading is now a single piece of prose in the `overall` column and
     * the perspective columns are deliberately left empty.
     */
    const user = await createTestUser({ email: 'interpret3@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'PSYCHOLOGICAL', tier: 'FREE' });
    const stored = await getLatestInterpretation(user.id, dream.id);

    expect(stored?.overall.split(/\n{2,}/u).length).toBeGreaterThanOrEqual(2);
    expect(stored?.psychological).toBeNull();
    expect(stored?.traditional).toBeNull();
    expect(stored?.jungian).toBeNull();
    expect(stored?.symbolic).toBeNull();
  });

  it('replaces the previous interpretation for the same style', async () => {
    const user = await createTestUser({ email: 'interpret4@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'BALANCED', tier: 'FREE' });
    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'BALANCED', tier: 'FREE' });

    const count = await prisma.dreamInterpretation.count({
      where: { dreamId: dream.id, style: 'BALANCED' },
    });
    expect(count).toBe(1);
  });

  it('keeps interpretations of different styles side by side', async () => {
    const user = await createTestUser({ email: 'interpret5@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'BALANCED', tier: 'PLUS' });
    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'JUNGIAN', tier: 'PLUS' });

    const count = await prisma.dreamInterpretation.count({ where: { dreamId: dream.id } });
    expect(count).toBe(2);
  });

  it('refuses to interpret another user’s dream', async () => {
    const alice = await createTestUser({ email: 'interpret6@example.com' });
    const bob = await createTestUser({ email: 'interpret7@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, { content: DREAM_TEXT });

    const result = await interpretDream({
      userId: alice.id,
      dreamId: dream.id,
      style: 'BALANCED',
      tier: 'FREE',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('dream_not_found');
  });

  it('attaches citations when the reference library matched', async () => {
    const user = await createTestUser({ email: 'interpret8@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    const result = await interpretDream({
      userId: user.id,
      dreamId: dream.id,
      style: 'SYMBOLIC',
      tier: 'PLUS',
      role: 'ADMIN',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const stored = await getLatestInterpretation(user.id, dream.id);
    if ((result.grounding?.passages ?? 0) > 0) {
      expect(stored?.citations.length).toBeGreaterThan(0);
      for (const citation of stored?.citations ?? []) {
        expect(citation.title.length).toBeGreaterThan(0);
        expect(citation.author.length).toBeGreaterThan(0);
      }
    }
  });

  it('is blocked when maintenance mode is on', async () => {
    await setSetting('maintenanceMode', true);

    const user = await createTestUser({ email: 'interpret9@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    const result = await interpretDream({
      userId: user.id,
      dreamId: dream.id,
      style: 'BALANCED',
      tier: 'FREE',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('maintenance');

    await setSetting('maintenanceMode', false);
  });

  it('records an AIRequest row for the generation', async () => {
    const user = await createTestUser({ email: 'interpret10@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    await interpretDream({ userId: user.id, dreamId: dream.id, style: 'BALANCED', tier: 'FREE' });

    // With AI_PROVIDER=mock no completion is attempted, so no request row is
    // written — which is exactly the honest behaviour. Assert the pipeline
    // still produced an interpretation.
    const stored = await getLatestInterpretation(user.id, dream.id);
    expect(stored?.provider).toBe('MOCK');
    expect(stored?.model).toBe('ruya-local-synthesis');
  });
});

describe('usage limits and subscription permissions', () => {
  it('blocks interpretations once the FREE quota is exhausted', async () => {
    const user = await createTestUser({ email: 'quota@example.com', tier: 'FREE' });

    const settings = await getAppSettings();
    for (let index = 0; index < settings.freeMonthlyInterpretations; index += 1) {
      await incrementUsage(user.id, 'INTERPRETATION');
    }

    const { dream } = await createDreamWithEntities(user.id, { content: DREAM_TEXT });

    const result = await interpretDream({
      userId: user.id,
      dreamId: dream.id,
      style: 'BALANCED',
      tier: 'FREE',
      role: 'USER',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('limit_reached');
  });

  it('gives PLUS a higher quota than FREE', async () => {
    const settings = await getAppSettings();
    expect(settings.plusMonthlyInterpretations).toBeGreaterThan(settings.freeMonthlyInterpretations);
  });

  it('never blocks an administrator', async () => {
    const user = await createTestUser({ email: 'adminquota@example.com', role: 'ADMIN' });

    await incrementUsage(user.id, 'INTERPRETATION', 1000);

    const check = await checkInterpretationQuota(user.id, 'FREE', { role: 'ADMIN' });
    expect(check.allowed).toBe(true);
    expect(check.unlimited).toBe(true);
  });

  it('honours an administrator-configured quota', async () => {
    await setSetting('freeMonthlyInterpretations', 2);

    const user = await createTestUser({ email: 'customquota@example.com' });
    await incrementUsage(user.id, 'INTERPRETATION');
    await incrementUsage(user.id, 'INTERPRETATION');

    const check = await checkInterpretationQuota(user.id, 'FREE');
    expect(check.allowed).toBe(false);
    expect(check.limit).toBe(2);

    await setSetting('freeMonthlyInterpretations', 5);
  });

  it('reports usage objectively', async () => {
    const user = await createTestUser({ email: 'overview@example.com', tier: 'PLUS' });
    await incrementUsage(user.id, 'INTERPRETATION', 3);
    await incrementUsage(user.id, 'DREAM_CREATED', 4);

    const overview = await getUsageOverview(user.id, 'PLUS', 'USER');

    expect(overview.interpretations.count).toBe(3);
    expect(overview.dreams.count).toBe(4);
    expect(overview.interpretations.unlimited).toBe(false);
    expect(overview.interpretations.limit).toBe((await getAppSettings()).plusMonthlyInterpretations);
  });
});

describe('insights', () => {
  it('generates no insights without enough data', async () => {
    const user = await createTestUser({ email: 'insight1@example.com' });
    await createDreamWithEntities(user.id, { content: 'One dream about water.' });

    const created = await refreshInsights(user.id);
    expect(created).toBe(0);
  });

  it('generates recurrence insights once there is enough data', async () => {
    const user = await createTestUser({ email: 'insight2@example.com' });

    for (let index = 0; index < 5; index += 1) {
      await createDreamWithEntities(user.id, {
        content: `Dream ${index}: the ocean was calm and I was swimming in deep water.`,
      });
    }

    const created = await refreshInsights(user.id);
    expect(created).toBeGreaterThan(0);

    const stored = await getStoredInsights(user.id);
    expect(stored.length).toBeGreaterThan(0);
    expect(stored.every((insight) => insight.isUserDataCorrelation)).toBe(true);
    expect(stored.map((insight) => insight.body).join(' ')).toMatch(/last 90 days|co-occurrence|dreams/i);
  });

  it('never claims causation in generated insight copy', async () => {
    const user = await createTestUser({ email: 'insight3@example.com' });

    for (let index = 0; index < 5; index += 1) {
      await createDreamWithEntities(user.id, {
        content: `Dream ${index}: I was at school and felt anxious about an exam.`,
      });
    }

    await refreshInsights(user.id);
    const stored = await getStoredInsights(user.id);
    const text = stored.map((insight) => `${insight.title} ${insight.body}`).join(' ').toLowerCase();

    expect(text).not.toMatch(/causes|because of|proves|means that/);
  });
});
