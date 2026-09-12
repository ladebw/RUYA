import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import type { ReadingExample } from '@/features/reading/examples';

export interface ExploreCardProps {
  example: ReadingExample;
  title: string;
  body: string;
  imageAlt: string;
  /**
   * The first card sits above the fold, so it loads eagerly and becomes the
   * LCP element. Everything below it stays lazy.
   */
  priority?: boolean;
}

/**
 * One Home exploration card.
 *
 * The whole card is the link, not just the arrow — on a phone the arrow is a
 * 40px target in a 300px card, and making only that tappable would be a
 * needless miss-tap generator. The arrow is decorative for the same reason.
 *
 * Artwork is data, not markup: it comes from `example.image`, so dropping in a
 * photograph is a one-line change in `features/reading/examples.ts`.
 */
export function ExploreCard({ example, title, body, imageAlt, priority }: ExploreCardProps) {
  return (
    <Link
      href={`/interpret?topic=${example.topic}`}
      className="group flex h-full flex-col overflow-hidden rounded-ruya-xl border border-border bg-surface shadow-ruya-xs transition-[transform,box-shadow,border-color] duration-300 ease-ruya hover:-translate-y-0.5 hover:border-border-strong hover:shadow-ruya-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[17/10] w-full overflow-hidden bg-surface-sunken">
        <Image
          src={example.image.src}
          alt={imageAlt}
          fill
          priority={priority}
          // One column until 1024px, two beyond it, capped by the 896px container.
          sizes="(min-width: 1024px) 448px, (min-width: 768px) 480px, 100vw"
          className="object-cover transition-transform duration-700 ease-ruya group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>

      <div className="flex flex-1 items-start gap-4 p-5">
        <div className="min-w-0 flex-1">
          <h3 className="ruya-serif text-heading text-foreground">{title}</h3>
          <p className="mt-1.5 text-small leading-snug text-muted">{body}</p>
        </div>

        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent-soft text-accent-strong transition-colors duration-300 ease-ruya group-hover:border-accent-strong group-hover:bg-accent-strong group-hover:text-background"
        >
          <ArrowRight className="size-4 rtl:rotate-180" />
        </span>
      </div>
    </Link>
  );
}
