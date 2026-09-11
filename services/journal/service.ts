import type { JournalKind, Prisma } from '@prisma/client';

import { prisma } from '@/db/client';

export interface JournalEntryInput {
  title: string;
  content: string;
  kind?: JournalKind;
  mood?: string | null;
  dreamId?: string | null;
  occurredAt?: Date;
}

/** Journal entries are always scoped to their owner. */
export async function listJournalEntries(
  userId: string,
  options: { kind?: JournalKind | null; limit?: number; offset?: number } = {},
) {
  const where: Prisma.JournalEntryWhereInput = { userId };
  if (options.kind) where.kind = options.kind;

  const [entries, total] = await Promise.all([
    prisma.journalEntry.findMany({
      where,
      include: { dream: { select: { id: true, title: true } } },
      orderBy: { occurredAt: 'desc' },
      take: Math.min(100, options.limit ?? 40),
      skip: options.offset ?? 0,
    }),
    prisma.journalEntry.count({ where }),
  ]);

  return { entries, total };
}

export async function createJournalEntry(userId: string, input: JournalEntryInput) {
  return prisma.journalEntry.create({
    data: {
      userId,
      title: input.title.slice(0, 140),
      content: input.content,
      kind: input.kind ?? 'INTUITION',
      mood: input.mood ?? null,
      dreamId: input.dreamId ?? null,
      occurredAt: input.occurredAt ?? new Date(),
    },
  });
}

export async function updateJournalEntry(
  userId: string,
  entryId: string,
  input: Partial<JournalEntryInput>,
) {
  const data: Prisma.JournalEntryUpdateManyMutationInput = {};
  if (input.title !== undefined) data.title = input.title.slice(0, 140);
  if (input.content !== undefined) data.content = input.content;
  if (input.mood !== undefined) data.mood = input.mood;
  if (input.kind !== undefined) data.kind = input.kind;
  if (input.occurredAt !== undefined) data.occurredAt = input.occurredAt;

  const result = await prisma.journalEntry.updateMany({ where: { id: entryId, userId }, data });
  return result.count > 0;
}

export async function deleteJournalEntry(userId: string, entryId: string): Promise<boolean> {
  const result = await prisma.journalEntry.deleteMany({ where: { id: entryId, userId } });
  return result.count > 0;
}

export async function getJournalEntry(userId: string, entryId: string) {
  return prisma.journalEntry.findFirst({
    where: { id: entryId, userId },
    include: { dream: { select: { id: true, title: true } } },
  });
}
