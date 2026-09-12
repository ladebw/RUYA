import Link from 'next/link';

import { cn } from '@/lib/utils';

/** Latin wordmark sizes. `tracking` is part of the mark's identity. */
const LATIN_SIZES = {
  sm: 'text-[0.95rem] tracking-[0.26em]',
  md: 'text-[1.35rem] tracking-[0.3em]',
  lg: 'text-[2rem] tracking-[0.34em]',
  xl: 'text-[2.75rem] tracking-[0.38em] sm:text-[3.5rem]',
} as const;

/**
 * Arabic wordmark sizes.
 *
 * Sized independently rather than reusing the Latin scale: Rakkas has a
 * different cap height and a much taller line box, and Arabic carries no
 * letter-spacing, so matching the Latin numbers would look wrong.
 */
const ARABIC_SIZES = {
  sm: 'text-[1.2rem]',
  md: 'text-[1.7rem]',
  lg: 'text-[2.35rem]',
  xl: 'text-[3.1rem] sm:text-[3.9rem]',
} as const;

export type LogoSize = keyof typeof LATIN_SIZES;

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
 * Two forms are rendered: `RUYA` and `رؤيا`. A CSS rule keyed on
 * `<html lang="ar">` decides which is painted, so the correct wordmark is on
 * screen from the first frame — including in server components, which cannot
 * read the request locale without forcing every page to be dynamic.
 *
 * The compact "R" monogram exists only for the favicon and app icon; the
 * visible brand is always the complete word.
 */
export function Logo({
  size = 'md',
  className,
  serif = true,
  href,
  accentDot = false,
}: LogoProps) {
  const dot = accentDot ? (
    <span className="ms-[0.06em] text-accent-strong" aria-hidden="true">
      .
    </span>
  ) : null;

  const content = (
    <span className={cn('inline-flex select-none items-baseline leading-none', className)}>
      <span
        className={cn(
          'ruya-wordmark-latin inline-block font-medium uppercase',
          // compensates the trailing letter-spacing so the mark optically centres
          '-me-[0.3em]',
          serif ? 'ruya-serif' : 'font-sans',
          LATIN_SIZES[size],
        )}
      >
        RUYA
        {dot}
      </span>

      <span
        className={cn('ruya-wordmark-arabic font-normal', ARABIC_SIZES[size])}
        lang="ar"
        dir="rtl"
      >
        رؤيا
        {dot}
      </span>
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
