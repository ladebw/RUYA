import Link from 'next/link';
import { ChevronRight, type LucideIcon } from 'lucide-react';

/**
 * A navigation row inside Profile.
 *
 * Used for destinations that are still real pages but are no longer tabs —
 * Reading history today. Kept visually identical to the rest of the profile so
 * it reads as part of the same list, not as a settings screen.
 */
export function ProfileRow({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3.5 rounded-ruya-lg border border-border bg-surface px-4 py-4 transition-colors duration-200 hover:border-border-strong hover:bg-surface-sunken"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-accent-soft text-accent-strong">
        <Icon className="size-4" strokeWidth={1.8} aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium text-foreground">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-small text-muted">{description}</span>
        ) : null}
      </span>

      <ChevronRight
        className="size-4 shrink-0 text-subtle transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180"
        aria-hidden="true"
      />
    </Link>
  );
}
