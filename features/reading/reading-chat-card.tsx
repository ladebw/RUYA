'use client';

import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';

export interface ReadingChatCardProps {
  readingId: string;
}

/**
 * The one action after a reading.
 *
 * It stays on the dark page rather than on paper, so it reads as a different
 * kind of thing from the reading above it: the informational cards are the
 * reading, and this is the door out of it. "Read something else" used to sit
 * beside it as an equal-weight button, which put starting over on the same
 * footing as going further.
 */
export function ReadingChatCard({ readingId }: ReadingChatCardProps) {
  const t = useT();

  return (
    <section className="animate-ruya-rise rounded-ruya-xl border border-accent/30 bg-surface px-5 py-6 text-center shadow-ruya-sm sm:px-7 sm:py-7">
      <span
        className="mx-auto grid size-10 place-items-center rounded-full border border-accent/40 bg-accent-soft text-accent-strong"
        aria-hidden="true"
      >
        <MessageCircle className="size-[1.15rem]" strokeWidth={1.7} />
      </span>

      <h2 className="ruya-serif mt-4 text-heading text-foreground">
        {t('reading.chatInviteTitle')}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-small leading-relaxed text-muted">
        {t('reading.chatInviteBody')}
      </p>

      <Button asChild size="lg" className="mt-5 w-full sm:w-auto">
        <Link href={`/chat/${readingId}`}>
          {t('reading.chatWithMe')}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </Button>
    </section>
  );
}
