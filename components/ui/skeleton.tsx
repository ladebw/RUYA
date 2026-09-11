import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ruya-skeleton h-4 w-full', className)} aria-hidden="true" {...props} />;
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn('space-y-2.5', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className="ruya-skeleton h-3"
          style={{ width: index === lines - 1 ? '62%' : '100%' }}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn('rounded-ruya-lg border border-border bg-surface p-4 sm:p-5', className)}
      aria-hidden="true"
    >
      <div className="flex items-center gap-3">
        <div className="ruya-skeleton size-9 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="ruya-skeleton h-3 w-1/3" />
          <div className="ruya-skeleton h-2.5 w-1/5" />
        </div>
      </div>
      <div className="mt-4 space-y-2.5">
        <div className="ruya-skeleton h-3 w-full" />
        <div className="ruya-skeleton h-3 w-4/5" />
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  );
}

export function SkeletonStat({ className }: { className?: string }) {
  return (
    <div
      className={cn('rounded-ruya-lg border border-border bg-surface p-4', className)}
      aria-hidden="true"
    >
      <div className="ruya-skeleton h-2.5 w-20" />
      <div className="ruya-skeleton mt-3 h-7 w-14" />
    </div>
  );
}

/** Page-level loading shell used by route `loading.tsx` files. */
export function PageSkeleton({
  title = true,
  children,
}: {
  title?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      {title ? (
        <div className="mb-6 space-y-3">
          <div className="ruya-skeleton h-7 w-1/2 max-w-xs" />
          <div className="ruya-skeleton h-3 w-2/3 max-w-sm" />
        </div>
      ) : null}
      {children ?? <SkeletonList count={3} />}
    </div>
  );
}

export const SkeletonBlock = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function SkeletonBlock({ className, ...props }, ref) {
    return <div ref={ref} className={cn('ruya-skeleton', className)} aria-hidden="true" {...props} />;
  },
);
