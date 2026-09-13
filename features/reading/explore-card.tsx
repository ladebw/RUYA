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
 * One Home discovery card.
 *
 * The whole card is the link, not just the arrow — on a phone the arrow is a
 * 40px target in a 400px card, and making only that tappable would be a
 * needless miss-tap generator. The arrow is decorative for the same reason.
 *
 * The artwork is portrait (1024×1536 masters), so the image viewport is 4:5
 * rather than a landscape band: these images carry their subject through the
 * middle of the frame, and a wide crop would cut roughly a third of each one
 * away. `object-cover` with a centre position keeps every principal object
 * whole; a card whose artwork needs something else sets `image.position`.
 *
 * Nothing is laid over the artwork — no gradient, no scrim, no border, no
 * badge. The images already carry gold and navy detail of their own, and the
 * title sits below them where it stays legible in both appearances.
 */
export function ExploreCard({ example, title, body, imageAlt, priority }: ExploreCardProps) {
  return (
    <Link
      href={`/interpret?topic=${example.topic}`}
      className="group flex h-full flex-col overflow-hidden rounded-ruya-xl border border-border bg-surface shadow-ruya-xs transition-[transform,box-shadow,border-color] duration-300 ease-ruya hover:-translate-y-0.5 hover:border-border-strong hover:shadow-ruya-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-sunken">
        <Image
          src={example.image.src}
          alt={imageAlt}
          fill
          priority={priority}
          /*
           * One column on phones, two from 640px, three from 1024px. The widest
           * a card ever renders is a shade under 610px (single column just
           * before the two-column breakpoint), and the narrowest is ~225px
           * inside the desktop shell, so the top band is bounded rather than a
           * bare `33vw` that would over-fetch on a wide screen.
           */
          sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 50vw, 340px"
          className="object-cover transition-transform duration-700 ease-ruya group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          style={{ objectPosition: example.image.position ?? 'center' }}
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
