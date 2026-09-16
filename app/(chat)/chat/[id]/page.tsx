import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { ReadingChatScreen } from '@/features/reading/chat/reading-chat-screen';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getConversation } from '@/services/reading/chat';
import { getReading } from '@/services/reading/service';
import { checkChatEntitlement } from '@/services/usage/service';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser('/interpret');
  const { id } = await params;
  const reading = await getReading(user.id, id);
  return { title: reading?.card.title ?? 'Chat' };
}

/**
 * The conversation that follows a reading.
 *
 * The reading is the context, and it is resolved here from its id rather than
 * being carried through the URL or pasted by the reader, so there is nothing to
 * copy across. Only what the conversation renders crosses to the client:
 * citations are stored per message for auditing but are deliberately not
 * serialised, because the reader is never shown where an answer came from.
 */
export default async function ReadingChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser('/interpret');
  const { id } = await params;
  const { t } = await getLocaleContext();

  const reading = await getReading(user.id, id);
  if (!reading) notFound();

  /*
   * The single entitlement gate, and the only place a conversation is entered.
   * Chat is planned as a paid capability; until billing exists this always
   * allows, so the experience can be built and tested. When it does exist, the
   * paywall replaces this redirect and nothing else in the app changes.
   */
  const entitlement = await checkChatEntitlement(user.id);
  if (!entitlement.allowed) redirect('/profile');

  const messages = await getConversation(user.id, reading.id);

  const conversation = messages.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  }));

  return (
    <ReadingChatScreen
      readingId={reading.id}
      readingTitle={reading.card.title}
      initialMessages={conversation}
      suggestions={buildSuggestions(reading.card.standOut, t)}
    />
  );
}

/** Suggestion chips derived from the reading itself. */
function buildSuggestions(
  standOut: Array<{ label: string }>,
  t: (key: string, values?: Record<string, string | number>) => string,
): string[] {
  const suggestions: string[] = [];

  const first = standOut[0];
  if (first) {
    suggestions.push(t('chat.suggestSymbol', { symbol: first.label.toLowerCase() }));
  }

  suggestions.push(t('chat.suggestDeeper'));
  suggestions.push(t('chat.suggestSign'));

  return suggestions.slice(0, 3);
}
