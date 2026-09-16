'use client';

import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';

export interface ReadingExperienceProps {
  readingId: string;
  /** Server-rendered card, passed through so it stays a server component. */
  card: ReactNode;
}

/**
 * The reading, and the one thing to do next.
 *
 * "Read something else" used to sit beside the conversation as an equal-weight
 * button, which put starting over on the same footing as going further. The
 * reading is a starting point, so the conversation is now the only action here;
 * another reading is reachable through the normal flow rather than competing
 * with it.
 *
 * The card itself is untouched by this component — it arrives already rendered.
 */
export function ReadingExperience({ readingId, card }: ReadingExperienceProps) {
  const t = useT();

  return (
    <>
      {card}

      <section className="mt-6 rounded-ruya-xl border border-border bg-surface/60 px-5 py-6 text-center sm:px-7 sm:py-7">
        <span
          className="mx-auto grid size-10 place-items-center rounded-full border border-accent/35 bg-accent-soft text-accent-strong"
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
    </>
  );
}
