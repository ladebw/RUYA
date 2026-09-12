import { NextResponse } from 'next/server';

import { prisma } from '@/db/client';
import { getCurrentUser } from '@/services/auth/session';
import { getConversation } from '@/services/reading/chat';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Conversation for one reading.
 *
 * The reader is resolved from the session and `getConversation` filters by
 * `userId`, so this can only ever return the caller's own conversation.
 *
 * Only what the conversation surface renders is returned. Citations are stored
 * on each message for auditing but are deliberately not serialised here: the
 * reader must never be shown where anything came from, and the surest way to
 * guarantee that is for the data never to leave the server.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  // Ownership check first, so a reading that is not yours is indistinguishable
  // from one that does not exist.
  const owned = await prisma.dream.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });

  if (!owned) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const rows = await getConversation(user.id, id);

  const messages = rows.map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json(
    { messages },
    { headers: { 'cache-control': 'private, no-store' } },
  );
}
