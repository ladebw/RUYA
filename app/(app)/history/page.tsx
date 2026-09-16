import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader } from '@/components/layout/page-header';
import { ReadingRow } from '@/features/reading/reading-row';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { listReadings } from '@/services/reading/service';
import { READING_TOPICS, TOPIC_LABELS, type ReadingTopic } from '@/services/reading/intent';
import { Chip } from '@/components/ui/chip';

export const metadata: Metadata = { title: 'History' };

function parseTopic(value: string | undefined): ReadingTopic | null {
  if (!value) return null;
  return (READING_TOPICS as readonly string[]).includes(value) ? (value as ReadingTopic) : null;
}

/**
 * History.
 *
 * Everything asked so far, newest first. The topic filter exists for finding
 * something again — it is not a mode selection, and nothing here changes how a
 * new reading is produced.
 */
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; topic?: string }>;
}) {
  const user = await requireUser('/history');
  const { t, locale } = await getLocaleContext();
  const params = await searchParams;

  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const topic = parseTopic(params.topic);

  const { readings, total, pageSize } = await listReadings(user.id, { page, pageSize: 20, topic });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const buildHref = (overrides: { topic?: string | null; page?: number }): string => {
    const next = new URLSearchParams();
    const nextTopic = overrides.topic === undefined ? (topic ?? '') : (overrides.topic ?? '');
    if (nextTopic) next.set('topic', nextTopic);
    const nextPage = overrides.page ?? 1;
    if (nextPage > 1) next.set('page', String(nextPage));
    const query = next.toString();
    return query ? `/history?${query}` : '/history';
  };

  return (
    <Container size="narrow" className="space-y-7 py-8 sm:py-12">
      <PageHeader
        eyebrow={t('nav.history')}
        title={t('reading.historyTitle')}
        description={t('reading.historySubtitle')}
        actions={
          <Button asChild>
            <Link href="/interpret">
              <Sparkles className="size-4" aria-hidden="true" />
              {t('reading.newReading')}
            </Link>
          </Button>
        }
      />

      {total > 0 ? (
        <div className="ruya-rail">
          <Chip label={t('common.all')} href={buildHref({ topic: null })} active={topic === null} />
          {READING_TOPICS.filter((entry) => entry !== 'general').map((entry) => (
            <Chip
              key={entry}
              label={TOPIC_LABELS[entry]}
              href={buildHref({ topic: entry })}
              active={topic === entry}
            />
          ))}
        </div>
      ) : null}

      {readings.length > 0 ? (
        <>
          <ul className="divide-y divide-border">
            {readings.map((reading) => (
              <li key={reading.id}>
                <ReadingRow reading={reading} locale={locale} />
              </li>
            ))}
          </ul>

          {totalPages > 1 ? (
            <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Pagination">
              {page > 1 ? (
                <Chip label={t('common.back')} href={buildHref({ page: page - 1 })} tone="muted" />
              ) : null}
              <span className="text-small tabular-nums text-subtle">
                {page} / {totalPages}
              </span>
              {page < totalPages ? (
                <Chip label={t('common.next')} href={buildHref({ page: page + 1 })} tone="muted" />
              ) : null}
            </nav>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={Sparkles}
          title={topic ? t('reading.historyEmpty') : t('reading.recentEmpty')}
          description={t('reading.recentEmptyBody')}
          action={
            <Button asChild>
              <Link href="/interpret">{t('reading.newReading')}</Link>
            </Button>
          }
        />
      )}
    </Container>
  );
}
