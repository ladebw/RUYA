import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestUser, disconnect, prisma, resetDatabase } from '../helpers/db';
import { signInAs } from '../helpers/session';

import {
  createDreamWithEntities,
  deleteDream,
  deleteInterpretations,
  duplicateDream,
  getDream,
  listDreams,
  updateDream,
  clearDreamMemory,
  exportUserDreams,
} from '@/services/dreams/service';
import { deleteJournalEntry, listJournalEntries } from '@/services/journal/service';
import { createPrediction, listPredictions } from '@/services/predictions/service';
import {
  deleteDreamAction,
  toggleFavoriteAction,
  updateDreamAction,
} from '@/features/dreams/actions';
import {
  createJournalEntryAction,
} from '@/features/intuition/actions';
import { listNotifications } from '@/services/notifications/service';
import { dismissInsight, getStoredInsights } from '@/services/insights/service';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});

/**
 * The critical isolation guarantee: no path may return another account's data,
 * even with a valid id and a signed-in session.
 */
describe('user isolation — dreams', () => {
  it('never returns another user’s dream from getDream, even with the exact id', async () => {
    const alice = await createTestUser({ email: 'alice@example.com' });
    const bob = await createTestUser({ email: 'bob@example.com' });

    const { dream: bobDream } = await createDreamWithEntities(bob.id, {
      title: 'Bob private dream',
      content: 'I was in a house with an unlocked door and shallow water.',
    });

    const asAlice = await getDream(alice.id, bobDream.id);
    expect(asAlice).toBeNull();

    const asBob = await getDream(bob.id, bobDream.id);
    expect(asBob).not.toBeNull();
    expect(asBob?.title).toBe('Bob private dream');
  });

  it('scopes listDreams to the owner', async () => {
    const alice = await createTestUser({ email: 'alice2@example.com' });
    const bob = await createTestUser({ email: 'bob2@example.com' });

    await createDreamWithEntities(alice.id, { content: 'Alice dream one about water.' });
    await createDreamWithEntities(alice.id, { content: 'Alice dream two about a door.' });
    await createDreamWithEntities(bob.id, { content: 'Bob dream about a snake.' });

    const aliceList = await listDreams(alice.id, {});
    const bobList = await listDreams(bob.id, {});

    expect(aliceList.total).toBe(2);
    expect(bobList.total).toBe(1);
    expect(aliceList.dreams.every((dream) => dream.title.length > 0)).toBe(true);
  });

  it('refuses to update another user’s dream', async () => {
    const alice = await createTestUser({ email: 'alice3@example.com' });
    const bob = await createTestUser({ email: 'bob3@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, {
      title: 'Original',
      content: 'A dream about a locked door.',
    });

    const result = await updateDream(alice.id, dream.id, { title: 'Hijacked' });
    expect(result.updated).toBe(false);

    const unchanged = await prisma.dream.findUnique({
      where: { id: dream.id },
      select: { title: true },
    });
    expect(unchanged?.title).toBe('Original');
  });

  it('refuses to delete another user’s dream', async () => {
    const alice = await createTestUser({ email: 'alice4@example.com' });
    const bob = await createTestUser({ email: 'bob4@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, { content: 'Bob dream about flying.' });

    expect(await deleteDream(alice.id, dream.id)).toBe(false);
    expect(await prisma.dream.count({ where: { id: dream.id } })).toBe(1);
  });

  it('refuses to delete another user’s interpretations', async () => {
    const alice = await createTestUser({ email: 'alice5@example.com' });
    const bob = await createTestUser({ email: 'bob5@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, { content: 'Bob dream about water.' });
    await prisma.dreamInterpretation.create({
      data: {
        dreamId: dream.id,
        userId: bob.id,
        style: 'BALANCED',
        title: 'Bob reading',
        summary: 'Summary',
        overall: 'Overall',
      },
    });

    expect(await deleteInterpretations(alice.id, dream.id)).toBe(0);
  });

  it('refuses to duplicate another user’s dream', async () => {
    const alice = await createTestUser({ email: 'alice6@example.com' });
    const bob = await createTestUser({ email: 'bob6@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, { content: 'Bob dream about rain.' });

    expect(await duplicateDream(alice.id, dream.id)).toBeNull();
    expect(await prisma.dream.count({ where: { userId: alice.id } })).toBe(0);
  });

  it('scopes export to the requesting account only', async () => {
    const alice = await createTestUser({ email: 'alice7@example.com' });
    const bob = await createTestUser({ email: 'bob7@example.com' });

    await createDreamWithEntities(alice.id, { content: 'Alice secret dream about the ocean.' });
    await createDreamWithEntities(bob.id, { content: 'Bob secret dream about a snake.' });

    const exported = await exportUserDreams(alice.id);

    expect(exported).toHaveLength(1);
    expect(exported[0]?.content).toContain('Alice secret dream');
    expect(JSON.stringify(exported)).not.toContain('Bob secret dream');
  });
});

describe('user isolation — server actions', () => {
  it('a forged dream id in a server action cannot modify another account', async () => {
    const alice = await createTestUser({ email: 'alice8@example.com' });
    const bob = await createTestUser({ email: 'bob8@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, {
      title: 'Bob only',
      content: 'Bob dream about a bridge.',
    });

    signInAs(alice.id, 'USER');

    const favoriteResult = await toggleFavoriteAction(dream.id, true);
    expect(favoriteResult.ok).toBe(false);

    const updateResult = await updateDreamAction(dream.id, { title: 'Taken over' });
    expect(updateResult.ok).toBe(false);

    const deleteResult = await deleteDreamAction(dream.id);
    expect(deleteResult.ok).toBe(false);

    const stillThere = await prisma.dream.findUnique({
      where: { id: dream.id },
      select: { title: true, isFavorite: true },
    });

    expect(stillThere?.title).toBe('Bob only');
    expect(stillThere?.isFavorite).toBe(false);
  });

  it('rejects an unauthenticated server action', async () => {
    const bob = await createTestUser({ email: 'bob9@example.com' });
    const { dream } = await createDreamWithEntities(bob.id, { content: 'Bob dream about a door.' });

    signInAs('', 'USER');
    const result = await deleteDreamAction(dream.id);

    expect(result.ok).toBe(false);
    expect(await prisma.dream.count({ where: { id: dream.id } })).toBe(1);
  });
});

describe('user isolation — journal, predictions, insights, notifications', () => {
  it('scopes journal entries', async () => {
    const alice = await createTestUser({ email: 'ja@example.com' });
    const bob = await createTestUser({ email: 'jb@example.com' });

    signInAs(bob.id, 'USER');
    const form = new FormData();
    form.set('title', 'Bob note');
    form.set('content', 'A private intuition about the meeting.');
    form.set('kind', 'INTUITION');
    await createJournalEntryAction({ ok: false }, form);

    const aliceEntries = await listJournalEntries(alice.id);
    const bobEntries = await listJournalEntries(bob.id);

    expect(aliceEntries.total).toBe(0);
    expect(bobEntries.total).toBe(1);

    const entryId = bobEntries.entries[0]?.id ?? '';
    expect(await deleteJournalEntry(alice.id, entryId)).toBe(false);
    expect(await deleteJournalEntry(bob.id, entryId)).toBe(true);
  });

  it('scopes predictions', async () => {
    const alice = await createTestUser({ email: 'pa@example.com' });
    const bob = await createTestUser({ email: 'pb@example.com' });

    await createPrediction(bob.id, {
      statement: 'Bob predicts something specific.',
      category: 'general',
      confidence: 50,
      targetDate: new Date(Date.now() + 86_400_000),
    });

    expect(await listPredictions(alice.id)).toHaveLength(0);
    expect(await listPredictions(bob.id)).toHaveLength(1);
  });

  it('scopes insights and refuses to dismiss another account’s insight', async () => {
    const alice = await createTestUser({ email: 'ia@example.com' });
    const bob = await createTestUser({ email: 'ib@example.com' });

    const insight = await prisma.insight.create({
      data: {
        userId: bob.id,
        kind: 'RECURRING_SYMBOL',
        title: 'Water returned 4 times',
        body: 'Water appeared in 4 dreams.',
        data: { slug: 'water', count: 4 },
      },
    });

    expect(await getStoredInsights(alice.id)).toHaveLength(0);
    expect(await dismissInsight(alice.id, insight.id)).toBe(false);
    expect(await dismissInsight(bob.id, insight.id)).toBe(true);
  });

  it('scopes notifications', async () => {
    const alice = await createTestUser({ email: 'na@example.com' });
    const bob = await createTestUser({ email: 'nb@example.com' });

    await prisma.notification.create({
      data: { userId: bob.id, type: 'SYSTEM', title: 'Bob only', body: 'Private.' },
    });

    expect(await listNotifications(alice.id)).toHaveLength(0);
    expect(await listNotifications(bob.id)).toHaveLength(1);
  });

  it('scopes AI memory clearing', async () => {
    const alice = await createTestUser({ email: 'ma@example.com' });
    const bob = await createTestUser({ email: 'mb@example.com' });

    const { dream } = await createDreamWithEntities(bob.id, {
      content: 'Bob dream about water and a door.',
    });
    await prisma.dream.update({
      where: { id: dream.id },
      data: { embedding: [0.1, 0.2, 0.3] },
    });

    await clearDreamMemory(alice.id);

    const after = await prisma.dream.findUnique({
      where: { id: dream.id },
      select: { embedding: true },
    });
    expect(after?.embedding.length).toBe(3);
  });
});

describe('dream CRUD', () => {
  it('creates a dream with extracted entities', async () => {
    const user = await createTestUser({ email: 'crud@example.com' });

    const { dream, entities } = await createDreamWithEntities(user.id, {
      title: '',
      content:
        'I was in a house with water on the floor. My mother was there and I felt anxious, then calm.',
    });

    expect(dream.id).toBeTruthy();
    expect(dream.title.length).toBeGreaterThan(0);
    expect(entities.symbols.length).toBeGreaterThan(0);

    const stored = await prisma.dreamSymbol.findMany({ where: { dreamId: dream.id } });
    const emotions = await prisma.dreamEmotion.findMany({ where: { dreamId: dream.id } });

    expect(stored.length).toBe(entities.symbols.length);
    expect(emotions.length).toBeGreaterThan(0);
  });

  it('re-extracts entities when the dream text is edited', async () => {
    const user = await createTestUser({ email: 'crud2@example.com' });

    const { dream } = await createDreamWithEntities(user.id, {
      content: 'A quiet room with a window.',
    });

    await updateDream(user.id, dream.id, {
      content: 'A flooded street with a snake and a locked door.',
    });

    const symbols = await prisma.dreamSymbol.findMany({ where: { dreamId: dream.id } });
    const slugs = symbols.map((symbol) => symbol.slug);

    expect(slugs).toContain('snake');
    expect(slugs).toContain('door');
    expect(slugs).not.toContain('window');
  });

  it('updates sleep context and flags', async () => {
    const user = await createTestUser({ email: 'crud3@example.com' });
    const { dream } = await createDreamWithEntities(user.id, { content: 'A dream about flying.' });

    const result = await updateDream(user.id, dream.id, {
      sleepQuality: 4,
      moodAfterWaking: 'restless',
      lucid: true,
      nightmare: false,
      recurring: true,
      isFavorite: true,
    });

    expect(result.updated).toBe(true);

    const updated = await prisma.dream.findUnique({
      where: { id: dream.id },
      select: { sleepQuality: true, moodAfterWaking: true, lucid: true, recurring: true, isFavorite: true },
    });

    expect(updated).toMatchObject({
      sleepQuality: 4,
      moodAfterWaking: 'restless',
      lucid: true,
      recurring: true,
      isFavorite: true,
    });
  });

  it('deletes a dream and cascades to its entities', async () => {
    const user = await createTestUser({ email: 'crud4@example.com' });
    const { dream } = await createDreamWithEntities(user.id, {
      content: 'A dream about water and a bridge.',
    });

    expect(await deleteDream(user.id, dream.id)).toBe(true);

    const [dreams, symbols, emotions] = await Promise.all([
      prisma.dream.count({ where: { id: dream.id } }),
      prisma.dreamSymbol.count({ where: { dreamId: dream.id } }),
      prisma.dreamEmotion.count({ where: { dreamId: dream.id } }),
    ]);

    expect(dreams).toBe(0);
    expect(symbols).toBe(0);
    expect(emotions).toBe(0);
  });

  it('filters by symbol, emotion, favorites and recurring', async () => {
    const user = await createTestUser({ email: 'crud5@example.com' });

    const { dream: waterDream } = await createDreamWithEntities(user.id, {
      content: 'The ocean was calm and I was swimming.',
    });
    const { dream: snakeDream } = await createDreamWithEntities(user.id, {
      content: 'A snake lay beside the door and I felt afraid.',
    });

    await updateDream(user.id, waterDream.id, { isFavorite: true });
    await updateDream(user.id, snakeDream.id, { recurring: true });

    expect((await listDreams(user.id, { symbol: 'ocean' })).total).toBe(1);
    expect((await listDreams(user.id, { filter: 'favorites' })).total).toBe(1);
    expect((await listDreams(user.id, { filter: 'recurring' })).total).toBe(1);
    expect((await listDreams(user.id, { filter: 'journal' })).total).toBe(2);
    expect((await listDreams(user.id, { emotion: 'fear' })).total).toBe(1);
  });

  it('paginates', async () => {
    const user = await createTestUser({ email: 'crud6@example.com' });

    for (let index = 0; index < 7; index += 1) {
      await createDreamWithEntities(user.id, { content: `Dream number ${index} about water.` });
    }

    const first = await listDreams(user.id, { pageSize: 3, page: 1 });
    const third = await listDreams(user.id, { pageSize: 3, page: 3 });

    expect(first.dreams).toHaveLength(3);
    expect(first.total).toBe(7);
    expect(third.dreams).toHaveLength(1);
  });
});
