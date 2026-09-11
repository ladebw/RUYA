import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading shell for the administrator panel: a metric row, a ranked panel and
 * a table, matching the real page geometry so nothing jumps on hydration.
 */
export default function AdminLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="space-y-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-3 w-full max-w-xl" />
      </div>

      <div className="animate-ruya-fade-in grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Card key={index} variant="default" padding="md" className="flex flex-col gap-3">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-2.5 w-24" />
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index} variant="default" padding="md" className="space-y-4">
            <Skeleton className="h-4 w-36" />
            {Array.from({ length: 5 }).map((_, row) => (
              <div key={row} className="flex items-center gap-3">
                <Skeleton className="h-3 w-4" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-1.5 w-full" />
                </div>
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </Card>
        ))}
      </div>

      <Card variant="default" padding="none" className="overflow-hidden">
        <div className="border-b border-border bg-surface-sunken px-4 py-3">
          <Skeleton className="h-3 w-40" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 6 }).map((_, row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-3.5">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="hidden h-3 w-56 sm:block" />
              <Skeleton className="hidden h-5 w-16 sm:block" />
              <Skeleton className="ms-auto h-3 w-20" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
