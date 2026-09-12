'use client';

import Link from 'next/link';
import { MessageCircle, Sparkles } from 'lucide-react';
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
 *
 * The two ways forward sit together at the foot of the reading, with the
 * conversation as the primary action — a reading is a starting point, not a
 * finished object.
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

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="outline" size="lg" className="sm:flex-1">
          <Link href="/home">
            <Sparkles className="size-4" aria-hidden="true" />
            {t('reading.readAgain')}
          </Link>
        </Button>

        {open ? null : (
          <Button
            type="button"
            size="lg"
            className="sm:flex-1"
            onClick={() => setOpen(true)}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            {t('reading.chatAboutThis')}
          </Button>
        )}
      </div>

      {open ? (
        <ReadingChat
          readingId={readingId}
          initialMessages={messages}
          suggestions={suggestions}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
