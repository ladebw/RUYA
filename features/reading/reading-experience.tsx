'use client';

import { MessageCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';
import { ReadingChat, type ConversationMessage } from '@/features/reading/reading-chat';

export interface ReadingExperienceProps {
  readingId: string;
  /** Server-rendered card, passed through so it stays a server component. */
  card: ReactNode;
  messages: ConversationMessage[];
  suggestions: string[];
}

/**
 * Owns the only interactive decision on a reading page: whether the
 * conversation is open. Everything else stays server-rendered.
 */
export function ReadingExperience({
  readingId,
  card,
  messages,
  suggestions,
}: ReadingExperienceProps) {
  const t = useT();
  const [open, setOpen] = useState(messages.length > 0);

  return (
    <>
      {card}

      {open ? (
        <ReadingChat
          readingId={readingId}
          initialMessages={messages}
          suggestions={suggestions}
          onClose={() => setOpen(false)}
        />
      ) : (
        <Button
          type="button"
          size="lg"
          onClick={() => setOpen(true)}
          className="mt-8 w-full sm:w-auto"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          {t('reading.chatAboutThis')}
        </Button>
      )}
    </>
  );
}
