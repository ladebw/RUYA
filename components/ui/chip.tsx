import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface ChipProps {
  label: string;
  href?: string;
  icon?: LucideIcon;
  count?: number;
  active?: boolean;
  className?: string;
  tone?: 'default' | 'accent' | 'muted';
}

/** Compact, tappable token used for symbols, emotions, themes and filters. */
export function Chip({
  label,
  href,
  icon: Icon,
  count,
  active = false,
  className,
  tone = 'default',
}: ChipProps) {
  const classes = cn(
    'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-small font-medium',
    'transition-all duration-200 ease-ruya-soft',
    active
      ? 'border-primary bg-primary text-primary-foreground shadow-ruya-xs'
      : tone === 'accent'
        ? 'border-accent/35 bg-accent-soft text-accent-strong hover:border-accent/60'
        : tone === 'muted'
          ? 'border-border bg-surface-sunken text-muted hover:text-foreground'
          : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-sunken',
    className,
  );

  const inner = (
    <>
      {Icon ? <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden="true" /> : null}
      <span className="truncate">{label}</span>
      {typeof count === 'number' ? (
        <span
          className={cn(
            'ms-0.5 rounded-full px-1.5 py-px text-[0.6875rem] tabular-nums',
            active ? 'bg-primary-foreground/15' : 'bg-surface-sunken text-subtle',
          )}
        >
          {count}
        </span>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {inner}
      </Link>
    );
  }

  return <span className={classes}>{inner}</span>;
}
