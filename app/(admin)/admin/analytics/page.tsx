import type { Metadata } from 'next';
import { BarChart3, LineChart } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/primitives';
import { PageHeader, Section } from '@/components/layout/page-header';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { getEventCounts } from '@/services/analytics/events';
import { getPlatformUsage } from '@/services/usage/service';

export const metadata: Metadata = { title: 'Analytics' };

export default async function AdminAnalyticsPage() {
  const { t, locale } = await getLocaleContext();

  const since = new Date(Date.now() - 30 * 86_400_000);
  const [events, usage] = await Promise.all([getEventCounts(since), getPlatformUsage()]);

  const peakEvent = events.reduce((highest, event) => Math.max(highest, event.count), 0);
  const peakUsage = usage.reduce((highest, row) => Math.max(highest, row.total), 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.analytics')}
        description={t('admin.aggregateOnly')}
        variant="plain"
      />

      <Card
        variant="elevated"
        padding="md"
        className="flex flex-wrap items-start gap-x-4 gap-y-3 border-accent/30 bg-accent-soft"
      >
        <BarChart3 className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-small text-accent-strong">{t('admin.aggregateOnly')}</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('admin.analytics')} description={t('insights.windowLast30')}>
          <Card variant="default" padding="md">
            {events.length > 0 ? (
              <ol className="space-y-3">
                {events.map((event, index) => (
                  <li key={event.name} className="flex items-center gap-3">
                    <span className="w-5 shrink-0 text-small tabular-nums text-subtle">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-small font-medium text-foreground">
                          {event.name}
                        </span>
                        <span className="shrink-0 text-small tabular-nums text-muted">
                          {formatNumber(event.count, locale)}
                        </span>
                      </span>
                      <Progress
                        className="mt-1.5"
                        value={peakEvent === 0 ? 0 : (event.count / peakEvent) * 100}
                      />
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={LineChart}
                title={t('insights.emptyTitle')}
                description={t('insights.emptyBody')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>

        <Section title={t('subscription.usage')} description={t('insights.windowLast30')}>
          <Card variant="default" padding="md">
            {usage.length > 0 ? (
              <ol className="space-y-3">
                {usage.map((row, index) => (
                  <li key={`${row.kind}-${row.period}`} className="flex items-center gap-3">
                    <span className="w-5 shrink-0 text-small tabular-nums text-subtle">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-small font-medium text-foreground">
                          {row.kind}
                        </span>
                        <span className="shrink-0 text-small tabular-nums text-muted">
                          {formatNumber(row.total, locale)}
                        </span>
                      </span>
                      <Progress
                        className="mt-1.5"
                        value={peakUsage === 0 ? 0 : (row.total / peakUsage) * 100}
                      />
                      <span className="mt-1 block text-small text-subtle">{row.period}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={BarChart3}
                title={t('insights.emptyTitle')}
                description={t('insights.emptyBody')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>
      </div>

      <Section title={t('settings.privacy')}>
        <Card variant="sunken" padding="md">
          <p className="text-small text-muted">{t('landing.featurePrivacyBody')}</p>
        </Card>
      </Section>
    </div>
  );
}
