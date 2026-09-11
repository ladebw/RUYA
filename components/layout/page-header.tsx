import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  /** Serif headings are the editorial default; `sans` suits dense admin pages. */
  variant?: 'editorial' | 'plain';
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
  variant = 'editorial',
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? <p className="ruya-eyebrow mb-2">{eyebrow}</p> : null}
        <h1
          className={cn(
            'text-title text-foreground',
            variant === 'editorial' ? 'ruya-serif' : 'font-sans font-medium',
          )}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-body text-muted">{description}</p>
        ) : null}
      </div>

      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-4', className)}>
      {title ? (
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-subheading font-medium text-foreground">{title}</h2>
            {description ? <p className="mt-1 text-small text-muted">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Consistent max-width container for every product page. */
export function Container({
  children,
  className,
  size = 'default',
}: {
  children: ReactNode;
  className?: string;
  size?: 'narrow' | 'default' | 'wide';
}) {
  const maxWidth = {
    narrow: 'max-w-2xl',
    default: 'max-w-4xl',
    wide: 'max-w-7xl',
  }[size];

  return (
    <div className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', maxWidth, className)}>
      {children}
    </div>
  );
}
