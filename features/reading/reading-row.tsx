import Link from 'next/link';

import { getTranslator } from '@/lib/i18n/translator';
import { formatRelativeTime } from '@/lib/utils';
import type { READING_LIST_SELECT } from '@/services/reading/service';
import type { Prisma } from '@prisma/client';

type ReadingRow = Prisma.DreamGetPayload<{ select: typeof READING_LIST_SELECT }>;

/**
 * A single line in a list of readings.
 *
 * A row rather than a card: History is a list of things you asked, not a
 * gallery of objects. The title is the reading's own generated title.
 */
export async function ReadingRow({ reading, locale = 'en' }: { reading: ReadingRow; locale?: string }) {
  const t = await getTranslator();
  const interpretation = reading.interpretations[0];

  return (
    <Link
      href={`/reading/${reading.id}`}
      className="group flex items-baseline gap-3 rounded-ruya px-3 py-3 transition-colors hover:bg-surface-sunken"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body text-foreground">
          {interpretation?.title ?? t('reading.yourReading')}
        </span>
        {interpretation?.summary ? (
          <span className="mt-0.5 line-clamp-1 block text-small text-subtle">
            {interpretation.summary}
          </span>
        ) : null}
      </span>

      <span className="shrink-0 text-[0.6875rem] text-subtle">
        {formatRelativeTime(reading.dreamDate, locale)}
      </span>
    </Link>
  );
}
