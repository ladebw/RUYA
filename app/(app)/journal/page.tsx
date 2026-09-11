import type { Metadata } from 'next';
import { NotebookPen } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader } from '@/components/layout/page-header';
import { JournalEntryForm } from '@/features/intuition/journal-entry-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { listJournalEntries } from '@/services/journal/service';

export const metadata: Metadata = { title: 'Journal' };

const KIND_LABELS: Record<string, string> = {
  DREAM_NOTE: 'Dream note',
  INTUITION: 'Intuition',
  SYNCHRONICITY: 'Synchronicity',
  VISUALIZATION: 'Visualisation',
  REFLECTION: 'Reflection',
};

export default async function JournalPage() {
  const user = await requireUser('/journal');
  const { t, locale } = await getLocaleContext();

  const { entries, total } = await listJournalEntries(user.id, { limit: 40 });

  return (
    <Container size="default" className="space-y-6 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.journal')}
        title={t('journal.title')}
        description={t('journal.subtitle')}
        actions={<JournalEntryForm kind="DREAM_NOTE" cta={t('journal.newEntry')} />}
      />

      {entries.length > 0 ? (
        <>
          <p className="text-small text-subtle">{total}</p>
          <div className="ruya-stagger space-y-3">
            {entries.map((entry) => (
              <Card key={entry.id} variant="default" padding="md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-subheading font-medium text-foreground">{entry.title}</h2>
                    <p className="mt-0.5 text-[0.6875rem] text-subtle">
                      {formatDate(entry.occurredAt, locale, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="default">{KIND_LABELS[entry.kind] ?? entry.kind}</Badge>
                    {entry.mood ? <Badge variant="outline">{entry.mood}</Badge> : null}
                  </div>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap text-body leading-relaxed text-muted">
                  {entry.content}
                </p>

                {entry.dream ? (
                  <p className="mt-3 text-[0.6875rem] text-subtle">
                    {t('nav.dreams')}: {entry.dream.title}
                  </p>
                ) : null}
              </Card>
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          icon={NotebookPen}
          title={t('journal.emptyTitle')}
          description={t('journal.emptyBody')}
          action={<JournalEntryForm kind="DREAM_NOTE" cta={t('journal.newEntry')} />}
        />
      )}
    </Container>
  );
}
