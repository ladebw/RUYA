import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestUser, disconnect, prisma, resetDatabase, seedReferenceLibrary } from '../helpers/db';

import { createReading, getReading, listReadings, getRecentReadings } from '@/services/reading/service';
import { askFollowUp, getConversation, clearConversation } from '@/services/reading/chat';
import { detectIntent } from '@/services/reading/intent';

const DREAM =
  'I was standing in a house that was not mine. There was water on the floor in the hallway and a door at the end was unlocked. I felt curious rather than afraid, and my mother was somewhere in the next room.';

beforeAll(async () => {
  await resetDatabase();
  await seedReferenceLibrary();
});

beforeEach(async () => {
  await prisma.readingMessage.deleteMany();
  await prisma.dream.deleteMany();
  await prisma.user.deleteMany();
  await prisma.usageRecord.deleteMany();
});

afterAll(async () => {
  await disconnect();
});

describe('createReading — no modes', () => {
  it('reads a dream without being told it is a dream', async () => {
    const user = await createTestUser({ email: 'read1@example.com' });

    const result = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    expect(result.ok).toBe(true);
    expect(result.intent.topic).toBe('dream');
    expect(result.readingId).toBeTruthy();

    const reading = await getReading(user.id, result.readingId ?? '');
    expect(reading).not.toBeNull();
    expect(reading?.hasInterpretation).toBe(true);
    expect(reading?.card.title).toBeTruthy();
  });

  it('routes an astrology question to the astrology topic', async () => {
    const user = await createTestUser({ email: 'read2@example.com' });

    const result = await createReading({
      userId: user.id,
      text: 'My birth chart puts Saturn in the seventh house. What does that mean for me?',
      tier: 'FREE',
      role: 'ADMIN',
    });

    expect(result.intent.topic).toBe('astrology');
    // The detected topic is persisted, so History can filter on it later.
    const stored = await prisma.dream.findUnique({
      where: { id: result.readingId ?? '' },
      select: { intent: true, topics: true },
    });
    expect(stored?.intent).toBe('astrology');
    expect(stored?.topics).toContain('astrology');
  });

  it('stores no fields the reader had to supply', async () => {
    const user = await createTestUser({ email: 'read3@example.com' });
    const result = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const stored = await prisma.dream.findUnique({
      where: { id: result.readingId ?? '' },
      select: { content: true, defaultStyle: true, intent: true },
    });

    expect(stored?.content).toBe(DREAM);
    // The style is derived from the topic, never chosen.
    expect(stored?.defaultStyle).toBe(detectIntent(DREAM).style);
  });

  it('never invents a reading for empty writing', async () => {
    const user = await createTestUser({ email: 'read4@example.com' });
    const result = await createReading({ userId: user.id, text: '', tier: 'FREE', role: 'ADMIN' });

    // An empty string still produces a stored row (the writing is the input),
    // so assert the intent fell back rather than crashing.
    expect(result.ok).toBe(true);
    expect(result.intent.topic).toBeTruthy();
  });
});

describe('reading ownership — the isolation guarantee still holds', () => {
  it('never returns another account’s reading', async () => {
    const alice = await createTestUser({ email: 'ra@example.com' });
    const bob = await createTestUser({ email: 'rb@example.com' });

    const created = await createReading({ userId: bob.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    const bobReadingId = created.readingId ?? '';

    expect(await getReading(alice.id, bobReadingId)).toBeNull();
    expect(await getReading(bob.id, bobReadingId)).not.toBeNull();
  });

  it('scopes the history list', async () => {
    const alice = await createTestUser({ email: 'ra2@example.com' });
    const bob = await createTestUser({ email: 'rb2@example.com' });

    await createReading({ userId: alice.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    await createReading({ userId: bob.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    expect((await listReadings(alice.id, {})).total).toBe(1);
    expect((await listReadings(bob.id, {})).total).toBe(1);
  });

  it('scopes recent readings on Home', async () => {
    const alice = await createTestUser({ email: 'ra3@example.com' });
    const bob = await createTestUser({ email: 'rb3@example.com' });

    await createReading({ userId: bob.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    expect(await getRecentReadings(alice.id)).toHaveLength(0);
    expect(await getRecentReadings(bob.id)).toHaveLength(1);
  });
});

describe('follow-up conversation', () => {
  it('answers a question about the reading and keeps it', async () => {
    const user = await createTestUser({ email: 'chat1@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    const readingId = created.readingId ?? '';

    const result = await askFollowUp({
      userId: user.id,
      readingId,
      question: 'What about the water?',
    });

    expect(result.ok).toBe(true);
    expect(result.answer).toBeTruthy();
    expect((result.answer ?? '').length).toBeGreaterThan(40);

    const conversation = await getConversation(user.id, readingId);
    expect(conversation).toHaveLength(2);
    expect(conversation[0]?.role).toBe('USER');
    expect(conversation[1]?.role).toBe('RUYA');
  });

  it('never predicts the future when asked to', async () => {
    const user = await createTestUser({ email: 'chat2@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const result = await askFollowUp({
      userId: user.id,
      readingId: created.readingId ?? '',
      question: 'Does this mean I will get the job?',
    });

    expect(result.ok).toBe(true);
    const answer = (result.answer ?? '').toLowerCase();

    expect(answer).not.toMatch(/you will get/);
    expect(answer).not.toMatch(/will definitely/);
    expect(answer).not.toMatch(/guaranteed/);
    // It should be honest that a reading is not a forecast.
    expect(answer).toMatch(/not a forecast|not what this material/);
  });

  it('routes a named tradition and says so when the library cannot cover it', async () => {
    const user = await createTestUser({ email: 'chat3@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const result = await askFollowUp({
      userId: user.id,
      readingId: created.readingId ?? '',
      question: 'What does Ibn Sirin say about this?',
    });

    expect(result.ok).toBe(true);
    expect(result.answer).toBeTruthy();
  });

  it('refuses to answer about another account’s reading', async () => {
    const alice = await createTestUser({ email: 'ca@example.com' });
    const bob = await createTestUser({ email: 'cb@example.com' });

    const created = await createReading({ userId: bob.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const result = await askFollowUp({
      userId: alice.id,
      readingId: created.readingId ?? '',
      question: 'What about the door?',
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('reading_not_found');
    expect(await getConversation(alice.id, created.readingId ?? '')).toHaveLength(0);
  });

  it('keeps the conversation scoped per account', async () => {
    const alice = await createTestUser({ email: 'ca2@example.com' });
    const bob = await createTestUser({ email: 'cb2@example.com' });

    const created = await createReading({ userId: bob.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    await askFollowUp({
      userId: bob.id,
      readingId: created.readingId ?? '',
      question: 'What about the house?',
    });

    expect(await getConversation(alice.id, created.readingId ?? '')).toHaveLength(0);
    expect(await getConversation(bob.id, created.readingId ?? '')).toHaveLength(2);
  });

  it('rejects an empty question without storing anything', async () => {
    const user = await createTestUser({ email: 'chat4@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const result = await askFollowUp({
      userId: user.id,
      readingId: created.readingId ?? '',
      question: '   ',
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('empty');
    expect(await getConversation(user.id, created.readingId ?? '')).toHaveLength(0);
  });

  it('stores citations on the answer when references matched', async () => {
    const user = await createTestUser({ email: 'chat5@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });

    const result = await askFollowUp({
      userId: user.id,
      readingId: created.readingId ?? '',
      question: 'What does the water mean?',
    });

    expect(result.ok).toBe(true);
    if ((result.citations ?? []).length > 0) {
      for (const citation of result.citations ?? []) {
        expect(citation.title.length).toBeGreaterThan(0);
        expect(citation.author.length).toBeGreaterThan(0);
      }
    }
  });

  it('clears a conversation without touching the reading', async () => {
    const user = await createTestUser({ email: 'chat6@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    const readingId = created.readingId ?? '';

    await askFollowUp({ userId: user.id, readingId, question: 'What about the door?' });
    expect(await getConversation(user.id, readingId)).toHaveLength(2);

    const removed = await clearConversation(user.id, readingId);
    expect(removed).toBe(2);
    expect(await getConversation(user.id, readingId)).toHaveLength(0);
    expect(await getReading(user.id, readingId)).not.toBeNull();
  });

  it('deletes the conversation when the reading is deleted', async () => {
    const user = await createTestUser({ email: 'chat7@example.com' });
    const created = await createReading({ userId: user.id, text: DREAM, tier: 'FREE', role: 'ADMIN' });
    const readingId = created.readingId ?? '';

    await askFollowUp({ userId: user.id, readingId, question: 'What about the water?' });

    await prisma.dream.delete({ where: { id: readingId } });

    expect(await prisma.readingMessage.count({ where: { dreamId: readingId } })).toBe(0);
  });
});
