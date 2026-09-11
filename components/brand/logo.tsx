import Link from 'next/link';

import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'text-[0.95rem] tracking-[0.26em]',
  md: 'text-[1.35rem] tracking-[0.3em]',
  lg: 'text-[2rem] tracking-[0.34em]',
  xl: 'text-[2.75rem] tracking-[0.38em] sm:text-[3.5rem]',
} as const;

export type LogoSize = keyof typeof SIZES;

export interface LogoProps {
  size?: LogoSize;
  className?: string;
  /** Renders the wordmark in the editorial serif instead of the UI sans. */
  serif?: boolean;
  /** Wraps the wordmark in a link to the given href. */
  href?: string;
  /** Adds a muted gold full stop — used sparingly, on the landing page only. */
  accentDot?: boolean;
}

/**
 * The RUYA wordmark.
 *
 * The visible brand is always the complete word — the compact "R" monogram
 * exists only for the favicon and app icon. The colour is inherited so it
 * always contrasts with whichever atmosphere is active.
 */
export function Logo({
  size = 'md',
  className,
  serif = true,
  href,
  accentDot = false,
}: LogoProps) {
  const content = (
    <span
      className={cn(
        'inline-flex select-none items-baseline font-medium uppercase leading-none',
        '-me-[0.3em]', // compensates the trailing letter-spacing
        serif ? 'ruya-serif' : 'font-sans',
        SIZES[size],
        className,
      )}
    >
      RUYA
      {accentDot ? (
        <span className="ms-[0.06em] text-accent-strong" aria-hidden="true">
          .
        </span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="RUYA — home"
        className="inline-flex items-center rounded-ruya-sm transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {content}
      </Link>
    );
  }

  return content;
}
