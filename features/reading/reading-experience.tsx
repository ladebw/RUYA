'use client';

import Link from 'next/link';
import { MessageCircle, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';

export interface ReadingExperienceProps {
  readingId: string;
  /** Server-rendered card, passed through so it stays a server component. */
  card: ReactNode;
}

/**
 * A reading and the two ways out of it.
 *
 * The conversation is a screen of its own rather than something that unfolds
 * inside the reading, so this is a pair of links and holds no state. Reading is
 * the primary action because a reading is a starting point, not a finished
 * object — but a finished object is not what you want either, which is why the
 * conversation sits beside it rather than behind a menu.
 */
export function ReadingExperience({ readingId, card }: ReadingExperienceProps) {
  const t = useT();

  return (
    <>
      {card}

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="outline" size="lg" className="sm:flex-1">
          <Link href="/interpret">
            <Sparkles className="size-4" aria-hidden="true" />
            {t('reading.readAgain')}
          </Link>
        </Button>

        <Button asChild size="lg" className="sm:flex-1">
          <Link href={`/chat/${readingId}`}>
            <MessageCircle className="size-4" aria-hidden="true" />
            {t('reading.chatWithMe')}
          </Link>
        </Button>
      </div>
    </>
  );
}
