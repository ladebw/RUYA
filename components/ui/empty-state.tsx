import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
  /** `panel` renders a bordered card; `plain` renders bare content. */
  variant?: 'panel' | 'plain';
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Every list in RUYA has a designed empty state — and never invented
 * statistics to fill the space.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
  variant = 'panel',
  size = 'md',
}: EmptyStateProps) {
  const sizes = {
    sm: { wrap: 'px-4 py-8', icon: 'size-9', iconInner: 'size-4', title: 'text-body' },
    md: { wrap: 'px-5 py-12', icon: 'size-12', iconInner: 'size-5', title: 'text-subheading' },
    lg: { wrap: 'px-6 py-16', icon: 'size-14', iconInner: 'size-6', title: 'text-heading' },
  }[size];

  return (
    <div
      className={cn(
        'flex flex-col items-center text-center',
        sizes.wrap,
        variant === 'panel' &&
          'rounded-ruya-lg border border-dashed border-border-strong bg-surface/50',
        className,
      )}
    >
      {Icon ? (
        <span
          className={cn(
            'mb-4 flex items-center justify-center rounded-full border border-border bg-surface-sunken text-accent-strong',
            sizes.icon,
          )}
          aria-hidden="true"
        >
          <Icon className={sizes.iconInner} strokeWidth={1.6} />
        </span>
      ) : null}

      <h3 className={cn('ruya-serif text-foreground', sizes.title)}>{title}</h3>

      {description ? (
        <p className="mt-2 max-w-sm text-small text-muted">{description}</p>
      ) : null}

      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
