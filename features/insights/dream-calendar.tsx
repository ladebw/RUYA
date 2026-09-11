import Link from 'next/link';

import { Card } from '@/components/ui/card';
import { getTranslator } from '@/lib/i18n/translator';
import { cn, toDayKey } from '@/lib/utils';
import type { DreamCalendarDay } from '@/services/insights/service';

export interface DreamCalendarProps {
  month: Date;
  days: DreamCalendarDay[];
  locale?: string;
  /** Base path used for the previous/next month links. */
  basePath?: string;
}

/**
 * Month calendar of dream activity.
 *
 * Each day with entries carries a subtle indicator and links to the filtered
 * journal for that date. Weeks start on Monday.
 */
export async function DreamCalendar({
  month,
  days,
  locale = 'en',
  basePath = '/insights',
}: DreamCalendarProps) {
  const t = await getTranslator();

  const byDay = new Map(days.map((day) => [day.dayKey, day]));

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstOfMonth = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  // Monday-first offset.
  const startOffset = (firstOfMonth.getDay() + 6) % 7;

  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  }).format(firstOfMonth);

  const weekdayLabels = Array.from({ length: 7 }).map((_, index) => {
    const reference = new Date(2024, 0, 1 + index); // 2024-01-01 was a Monday
    return new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(reference);
  });

  const previous = new Date(year, monthIndex - 1, 1);
  const next = new Date(year, monthIndex + 1, 1);

  const cells: Array<{ dayNumber: number; key: string; entry?: DreamCalendarDay } | null> = [];

  for (let index = 0; index < startOffset; index += 1) cells.push(null);

  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber += 1) {
    const date = new Date(year, monthIndex, dayNumber);
    const key = toDayKey(date);
    cells.push({ dayNumber, key, entry: byDay.get(key) });
  }

  const todayKey = toDayKey(new Date());

  return (
    <Card variant="default" padding="md">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          href={`${basePath}?m=${previous.getFullYear()}-${`${previous.getMonth() + 1}`.padStart(2, '0')}`}
          className="flex size-8 items-center justify-center rounded-ruya text-muted transition-colors hover:bg-surface-sunken hover:text-foreground"
          aria-label={t('common.back')}
        >
          ‹
        </Link>

        <p className="text-subheading font-medium text-foreground">{monthLabel}</p>

        <Link
          href={`${basePath}?m=${next.getFullYear()}-${`${next.getMonth() + 1}`.padStart(2, '0')}`}
          className="flex size-8 items-center justify-center rounded-ruya text-muted transition-colors hover:bg-surface-sunken hover:text-foreground"
          aria-label={t('common.next')}
        >
          ›
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-1" role="grid">
        {weekdayLabels.map((label, index) => (
          <div
            key={`${label}-${index}`}
            className="pb-1 text-center text-[0.625rem] uppercase tracking-[0.08em] text-subtle"
            role="columnheader"
          >
            {label}
          </div>
        ))}

        {cells.map((cell, index) => {
          if (!cell) {
            return <div key={`empty-${index}`} aria-hidden="true" />;
          }

          const count = cell.entry?.count ?? 0;
          const isToday = cell.key === todayKey;

          const content = (
            <>
              <span className="text-[0.6875rem] tabular-nums">{cell.dayNumber}</span>
              {count > 0 ? (
                <span className="flex gap-0.5" aria-hidden="true">
                  {Array.from({ length: Math.min(count, 3) }).map((_, dotIndex) => (
                    <span key={dotIndex} className="size-1 rounded-full bg-accent" />
                  ))}
                </span>
              ) : null}
            </>
          );

          const classes = cn(
            'flex aspect-square flex-col items-center justify-center gap-1 rounded-ruya-sm border text-small transition-colors',
            count > 0
              ? 'border-accent/30 bg-accent-soft text-foreground'
              : 'border-transparent text-subtle',
            isToday && 'ring-1 ring-accent',
            count > 0 && 'hover:border-accent/60',
          );

          return count > 0 ? (
            <Link
              key={cell.key}
              href={`/dreams?from=${cell.key}&to=${cell.key}`}
              className={classes}
              role="gridcell"
              aria-label={`${cell.key}: ${count}`}
            >
              {content}
            </Link>
          ) : (
            <div key={cell.key} className={classes} role="gridcell">
              {content}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
