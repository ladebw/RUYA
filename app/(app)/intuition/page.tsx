import type { Metadata } from 'next';
import Link from 'next/link';
import { Eye, Info, Moon, NotebookPen, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { JournalEntryForm } from '@/features/intuition/journal-entry-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { listJournalEntries } from '@/services/journal/service';
import { getSetting } from '@/services/admin/settings';
import { SUPPORT_RESOURCES } from '@/services/safety/detection';

export const metadata: Metadata = { title: 'Intuition' };

const TABS = [
  { id: 'journal', labelKey: 'intuition.journalTab', href: '/intuition?tab=journal' },
  { id: 'synchronicity', labelKey: 'intuition.synchronTab', href: '/intuition?tab=synchronicity' },
  { id: 'practices', labelKey: 'intuition.practiceTab', href: '/intuition?tab=practices' },
  { id: 'perspectives', labelKey: 'intuition.perspectivesTab', href: '/intuition?tab=perspectives' },
];

const PRACTICES = [
  {
    title: 'Image holding',
    body: 'Choose one image from a recent dream. Hold it in attention for two minutes without interpreting it. Notice when the impulse to explain arrives, and let it pass.',
  },
  {
    title: 'Association chain',
    body: 'Write the image at the top of a page. Underneath, write whatever comes without censoring it. Keep going for ten items. The tenth is usually more informative than the first.',
  },
  {
    title: 'Two-column reading',
    body: 'In one column write what the dream might mean about your inner state. In the other, what it might refer to in waking life. Neither column is the answer; the gap between them often is.',
  },
  {
    title: 'Dream incubation',
    body: 'Before sleep, write one open question in your journal. Do not answer it. In the morning, record whatever you remember before reading the question back.',
  },
  {
    title: 'Re-entry',
    body: 'Return to a dream that stayed with you and write the next scene. Not as a wish, but as a continuation. What the dream does next is often revealing.',
  },
];

const PERSPECTIVES = [
  {
    title: 'What is claimed',
    body: 'Claims about clairvoyance and precognition are not scientifically established. Studies of prediction have not produced reliable evidence of information about future events, and apparent successes are usually explained by chance, selective memory and reinterpretation after the fact.',
  },
  {
    title: 'Why people experience it',
    body: 'The experience is nonetheless real. Coincidences are statistically common, memory favours confirmations over misses, and vague statements can be read as accurate once an outcome is known. None of this makes the experience dishonest — only worth recording carefully.',
  },
  {
    title: 'How this journal helps',
    body: 'Committing to a statement, a confidence level and a date before the outcome is known is the only way to see your own record honestly. That is why predictions here are locked at their target date and every edit is kept.',
  },
  {
    title: 'What RUYA will not do',
    body: 'RUYA will not tell you that a prediction is likely to come true, will not present statistics in a way that flatters your accuracy, and will not treat a dream as evidence about another person.',
  },
];

export default async function IntuitionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser('/intuition');
  const { t, locale } = await getLocaleContext();
  const params = await searchParams;

  const moduleEnabled = await getSetting('intuitionModuleEnabled');

  if (!moduleEnabled) {
    return (
      <Container size="narrow" className="py-6 sm:py-9">
        <PageHeader
          eyebrow={t('nav.intuition')}
          title={t('intuition.title')}
          description={t('intuition.subtitle')}
        />
        <div className="mt-6">
          <EmptyState
            icon={Sparkles}
            title={t('settings.maintenance')}
            description={t('settings.maintenanceBody')}
          />
        </div>
      </Container>
    );
  }

  const tab = params.tab ?? 'journal';

  const [journalEntries, synchronicities] = await Promise.all([
    listJournalEntries(user.id, { kind: 'INTUITION', limit: 20 }),
    listJournalEntries(user.id, { kind: 'SYNCHRONICITY', limit: 20 }),
  ]);

  return (
    <Container size="default" className="space-y-7 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.intuition')}
        title={t('intuition.title')}
        description={t('intuition.subtitle')}
      />

      <Card variant="default" padding="md" className="border-accent/25 bg-accent-soft/50">
        <p className="flex items-start gap-2.5 text-small text-accent-strong">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('intuition.disclaimer')}
        </p>
      </Card>

      <nav className="ruya-rail" aria-label={t('nav.intuition')}>
        {TABS.map((entry) => (
          <Link
            key={entry.id}
            href={entry.href}
            className={
              tab === entry.id
                ? 'inline-flex h-9 items-center rounded-full border border-primary bg-primary px-3.5 text-small font-medium text-primary-foreground'
                : 'inline-flex h-9 items-center rounded-full border border-border bg-surface px-3.5 text-small font-medium text-muted transition-colors hover:text-foreground'
            }
          >
            {t(entry.labelKey)}
          </Link>
        ))}
        <Link
          href="/intuition/predictions"
          className="inline-flex h-9 items-center rounded-full border border-accent/35 bg-accent-soft px-3.5 text-small font-medium text-accent-strong"
        >
          {t('intuition.predictionsTab')}
        </Link>
      </nav>

      {tab === 'journal' ? (
        <Section
          title={t('intuition.journalTab')}
          action={<JournalEntryForm kind="INTUITION" />}
        >
          {journalEntries.entries.length > 0 ? (
            <div className="space-y-3">
              {journalEntries.entries.map((entry) => (
                <Card key={entry.id} variant="default" padding="md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-small font-medium text-foreground">{entry.title}</h3>
                      <p className="mt-0.5 text-[0.6875rem] text-subtle">
                        {formatDate(entry.occurredAt, locale, {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    {entry.mood ? <Badge variant="default">{entry.mood}</Badge> : null}
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-body text-muted">{entry.content}</p>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={NotebookPen}
              title={t('intuition.emptyJournalTitle')}
              description={t('intuition.emptyJournalBody')}
              action={<JournalEntryForm kind="INTUITION" />}
            />
          )}
        </Section>
      ) : null}

      {tab === 'synchronicity' ? (
        <Section
          title={t('intuition.synchronTab')}
          description={t('intuition.synchronicityBody')}
          action={<JournalEntryForm kind="SYNCHRONICITY" showImpact cta={t('intuition.newEntry')} />}
        >
          {synchronicities.entries.length > 0 ? (
            <div className="space-y-3">
              {synchronicities.entries.map((entry) => (
                <Card key={entry.id} variant="default" padding="md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-small font-medium text-foreground">{entry.title}</h3>
                      <p className="mt-0.5 text-[0.6875rem] text-subtle">
                        {formatDate(entry.occurredAt, locale)}
                      </p>
                    </div>
                    {entry.mood ? <Badge variant="accent">{entry.mood}</Badge> : null}
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-body text-muted">{entry.content}</p>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title={t('intuition.synchronicityTitle')}
              description={t('intuition.synchronicityBody')}
              action={<JournalEntryForm kind="SYNCHRONICITY" showImpact />}
            />
          )}
        </Section>
      ) : null}

      {tab === 'practices' ? (
        <Section title={t('intuition.practiceTab')}>
          <div className="grid gap-3 sm:grid-cols-2">
            {PRACTICES.map((practice) => (
              <Card key={practice.title} variant="default" padding="md">
                <h3 className="ruya-serif text-subheading text-foreground">{practice.title}</h3>
                <p className="mt-2 text-small leading-relaxed text-muted">{practice.body}</p>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {tab === 'perspectives' ? (
        <div className="space-y-6">
          <Section title={t('intuition.perspectivesTab')}>
            <div className="space-y-3">
              {PERSPECTIVES.map((perspective) => (
                <Card key={perspective.title} variant="default" padding="md">
                  <h3 className="ruya-serif text-subheading text-foreground">
                    {perspective.title}
                  </h3>
                  <p className="mt-2 text-small leading-relaxed text-muted">{perspective.body}</p>
                </Card>
              ))}
            </div>
          </Section>

          <Section title={t('profile.help')}>
            <Card variant="sunken" padding="md">
              <ul className="space-y-2">
                {SUPPORT_RESOURCES.map((resource) => (
                  <li key={resource} className="flex gap-2 text-small text-muted">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    {resource}
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-border pt-5">
        <Button asChild variant="ghost" size="sm">
          <Link href="/journal">
            <Eye className="size-3.5" aria-hidden="true" />
            {t('journal.title')}
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/insights">
            <Moon className="size-3.5" aria-hidden="true" />
            {t('nav.insights')}
          </Link>
        </Button>
      </div>
    </Container>
  );
}
