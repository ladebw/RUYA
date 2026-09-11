import type { Metadata } from 'next';
import { Moon, Sparkles, TrendingUp, Users, type LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/primitives';
import { PageHeader, Section } from '@/components/layout/page-header';
import { AuditedContentLookup } from '@/features/admin/components/audited-content-dialog';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate, formatNumber } from '@/lib/utils';
import { getDreamAnalytics } from '@/services/admin/service';

export const metadata: Metadata = { title: 'Dreams' };

export default async function AdminDreamsPage() {
  const { t, locale } = await getLocaleContext();
  const analytics = await getDreamAnalytics(30);

  const peakDay = analytics.dreamsPerDay.reduce(
    (highest, item) => (item.count > highest ? item.count : highest),
    0,
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.dreams')}
        description={t('admin.aggregateOnly')}
        variant="plain"
      />

      <Card
        variant="elevated"
        padding="md"
        className="flex flex-wrap items-start gap-x-4 gap-y-3 border-accent/30 bg-accent-soft"
      >
        <Moon className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-small text-accent-strong">{t('admin.aggregateOnly')}</p>
      </Card>

      <section className="grid gap-3 sm:grid-cols-3">
        <Metric
          label={t('interpret.wordCount', { count: '' }).trim()}
          value={formatNumber(analytics.averageWordCount, locale)}
        />
        <Metric
          label={t('insights.dreamFrequency')}
          value={formatNumber(analytics.dreamsPerDay.length, locale)}
        />
        <Metric label={t('insights.dreamCalendar')} value={formatNumber(peakDay, locale)} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('admin.topSymbols')} description={t('insights.windowLast30')}>
          <RankedList
            emptyIcon={Sparkles}
            emptyTitle={t('symbols.noResultsTitle')}
            emptyBody={t('symbols.noResultsBody')}
            rows={analytics.topSymbols.map((symbol) => ({
              key: symbol.canonicalName,
              label: symbol.canonicalName,
              count: symbol.count,
            }))}
          />
        </Section>

        <Section title={t('insights.emotionalPatterns')} description={t('insights.windowLast30')}>
          <RankedList
            emptyIcon={Users}
            emptyTitle={t('home.emptyEmotionsTitle')}
            emptyBody={t('home.emptyEmotionsBody')}
            rows={analytics.topEmotions.map((emotion) => ({
              key: emotion.label,
              label: emotion.label,
              count: emotion.count,
            }))}
          />
        </Section>

        <Section title={t('insights.dreamCategories')} description={t('insights.windowLast30')}>
          <RankedList
            emptyIcon={TrendingUp}
            emptyTitle={t('insights.emptyTitle')}
            emptyBody={t('insights.emptyBody')}
            rows={analytics.categories.map((category) => ({
              key: category.category,
              label: category.category,
              count: category.count,
            }))}
          />
        </Section>

        <Section title={t('admin.topStyles')} description={t('insights.windowLast30')}>
          <RankedList
            emptyIcon={TrendingUp}
            emptyTitle={t('insights.emptyTitle')}
            emptyBody={t('insights.emptyBody')}
            rows={analytics.stylePreferences.map((style) => ({
              key: style.style,
              label: style.style,
              count: style.count,
            }))}
          />
        </Section>
      </div>

      <Section title={t('insights.dreamFrequency')} description={t('insights.windowLast30')}>
        {analytics.dreamsPerDay.length > 0 ? (
          <Card variant="default" padding="md">
            <ul className="space-y-2.5">
              {analytics.dreamsPerDay.map((day) => (
                <li key={day.dayKey} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-small tabular-nums text-muted">
                    {formatDate(day.dayKey, locale, { day: 'numeric', month: 'short' })}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Progress value={peakDay === 0 ? 0 : (day.count / peakDay) * 100} />
                  </span>
                  <span className="w-10 shrink-0 text-end text-small tabular-nums text-foreground">
                    {day.count}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState
            icon={Moon}
            title={t('insights.emptyTitle')}
            description={t('insights.emptyBody')}
          />
        )}
      </Section>

      <Section title={t('interpret.styleLabel')} description={t('insights.windowLast30')}>
        {analytics.averageLengthByStyle.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] border-collapse">
                <caption className="sr-only">{t('interpret.styleLabel')}</caption>
                <thead>
                  <tr className="border-b border-border bg-surface-sunken">
                    <th scope="col" className="px-4 py-3 text-start text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('interpret.styleLabel')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('interpret.wordCount', { count: '' }).trim()}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.averageLengthByStyle.map((row) => (
                    <tr key={row.style} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-small font-medium text-foreground">{row.style}</td>
                      <td className="px-4 py-3 text-end text-small tabular-nums text-foreground">
                        {formatNumber(row.averageWords, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={TrendingUp}
            title={t('insights.emptyTitle')}
            description={t('insights.emptyBody')}
            size="sm"
          />
        )}
      </Section>

      <Section title={t('admin.viewContent')} description={t('admin.moderationWarning')}>
        <Card variant="sunken" padding="md">
          <AuditedContentLookup />
          <Badge variant="warning" size="md" className="mt-4">
            {t('admin.moderationWarning')}
          </Badge>
        </Card>
      </Section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card variant="default" padding="md" className="flex flex-col gap-1">
      <span className="ruya-eyebrow">{label}</span>
      <span className="text-heading font-medium tabular-nums text-foreground">{value}</span>
    </Card>
  );
}

function RankedList({
  rows,
  emptyIcon,
  emptyTitle,
  emptyBody,
}: {
  rows: Array<{ key: string; label: string; count: number }>;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyBody: string;
}) {
  const peak = rows[0]?.count ?? 0;

  return (
    <Card variant="default" padding="md">
      {rows.length > 0 ? (
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-small tabular-nums text-subtle">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate text-small font-medium text-foreground">{row.label}</span>
                  <span className="shrink-0 text-small tabular-nums text-muted">{row.count}</span>
                </span>
                <Progress className="mt-1.5" value={peak === 0 ? 0 : (row.count / peak) * 100} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyBody}
          size="sm"
          variant="plain"
        />
      )}
    </Card>
  );
}
