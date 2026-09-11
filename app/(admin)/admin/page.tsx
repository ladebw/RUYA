import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Activity,
  BookMarked,
  Coins,
  Compass,
  Moon,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/primitives';
import { PageHeader, Section } from '@/components/layout/page-header';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { getAdminOverview, getTopStyles, getTopSymbols } from '@/services/admin/service';

export const metadata: Metadata = { title: 'Admin' };

export default async function AdminOverviewPage() {
  const { t, locale } = await getLocaleContext();
  const [overview, topSymbols, topStyles] = await Promise.all([
    getAdminOverview(),
    getTopSymbols(30, 10),
    getTopStyles(30),
  ]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.overview')}
        description={t('admin.aggregateOnly')}
        variant="plain"
      />

      <Card
        variant="default"
        padding="md"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-accent/30 bg-accent-soft"
      >
        <Badge variant="accent" size="md">
          {t('admin.title')}
        </Badge>
        <p className="min-w-0 flex-1 text-small text-accent-strong">
          {t('admin.aggregateOnly')}
        </p>
        <Link
          href="/admin/dreams"
          className="text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('admin.dreams')}
        </Link>
      </Card>

      <Section title={t('admin.overview')}>
        <div className="ruya-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={Users}
            label={t('admin.totalUsers')}
            value={formatNumber(overview.totalUsers, locale)}
            lines={[
              `${t('admin.activeUsers')} · ${formatNumber(overview.activeUsers30d, locale)}`,
              `${t('admin.suspend')} · ${formatNumber(overview.suspendedUsers, locale)}`,
            ]}
          />
          <StatCard
            icon={UserPlus}
            label={t('admin.newRegistrations')}
            value={formatNumber(overview.newUsers30d, locale)}
            lines={[`7d · ${formatNumber(overview.newUsers7d, locale)}`]}
          />
          <StatCard
            icon={Moon}
            label={t('admin.dreamsCreated')}
            value={formatNumber(overview.totalDreams, locale)}
            lines={[`7d · ${formatNumber(overview.dreams7d, locale)}`]}
          />
          <StatCard
            icon={Sparkles}
            label={t('admin.interpretationsGenerated')}
            value={formatNumber(overview.totalInterpretations, locale)}
            lines={[`${t('nav.journal')} · ${formatNumber(overview.totalJournalEntries, locale)}`]}
          />
          <StatCard
            icon={Activity}
            label={t('admin.aiRequests')}
            value={formatNumber(overview.aiRequests30d, locale)}
            lines={[
              `${overview.aiErrorRate}% · ${formatNumber(overview.averageLatencyMs, locale)} ms`,
            ]}
          />
          <StatCard
            icon={Coins}
            label={t('admin.tokensConsumed')}
            value={formatNumber(overview.aiTokens30d, locale)}
            lines={[t('admin.aggregateOnly')]}
          />
          <StatCard
            icon={Coins}
            label={t('admin.estimatedCost')}
            value={formatCurrency(overview.aiEstimatedCost30d, locale)}
            lines={[t('admin.aggregateOnly')]}
          />
          <StatCard
            icon={BookMarked}
            label={t('admin.subscriptions')}
            value={formatNumber(overview.plusSubscribers, locale)}
            lines={[t('subscription.plus')]}
          />
        </div>
      </Section>

      <Section title={t('admin.retention')} description={t('admin.aggregateOnly')}>
        <div className="grid gap-3 sm:grid-cols-3">
          <RetentionCard label="Day 1" value={overview.retention.day1} />
          <RetentionCard label="Day 7" value={overview.retention.day7} />
          <RetentionCard label="Day 30" value={overview.retention.day30} />
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('admin.topSymbols')} description={t('insights.windowLast30')}>
          <Card variant="default" padding="md">
            {topSymbols.length > 0 ? (
              <ol className="space-y-3">
                {topSymbols.map((symbol, index) => (
                  <RankedRow
                    key={symbol.canonicalName}
                    rank={index + 1}
                    label={symbol.canonicalName}
                    count={symbol.count}
                    total={topSymbols[0]?.count ?? symbol.count}
                  />
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={Compass as never}
                title={t('symbols.noResultsTitle')}
                description={t('symbols.noResultsBody')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>

        <Section title={t('admin.topStyles')} description={t('insights.windowLast30')}>
          <Card variant="default" padding="md">
            {topStyles.length > 0 ? (
              <ol className="space-y-3">
                {topStyles.map((style, index) => (
                  <RankedRow
                    key={style.style}
                    rank={index + 1}
                    label={style.style}
                    count={style.count}
                    total={topStyles[0]?.count ?? style.count}
                  />
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={TrendingUp}
                title={t('insights.emptyTitle')}
                description={t('insights.emptyBody')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  lines,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  lines?: string[];
}) {
  return (
    <Card variant="default" padding="md" className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 text-subtle">
        <Icon className="size-3.5" aria-hidden="true" />
        <span className="ruya-eyebrow">{label}</span>
      </span>
      <span className="text-heading font-medium tabular-nums text-foreground">{value}</span>
      {lines?.filter(Boolean).map((line) => (
        <span key={line} className="text-small text-muted">
          {line}
        </span>
      ))}
    </Card>
  );
}

function RankedRow({
  rank,
  label,
  count,
  total,
}: {
  rank: number;
  label: string;
  count: number;
  total: number;
}) {
  return (
    <li className="flex items-center gap-3">
      <span className="w-5 shrink-0 text-small tabular-nums text-subtle">{rank}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-3">
          <span className="truncate text-small font-medium text-foreground">{label}</span>
          <span className="shrink-0 text-small tabular-nums text-muted">{count}</span>
        </span>
        <Progress className="mt-1.5" value={total === 0 ? 0 : (count / total) * 100} />
      </span>
    </li>
  );
}

function RetentionCard({ label, value }: { label: string; value: number }) {
  return (
    <Card variant="default" padding="md">
      <p className="ruya-eyebrow">{label}</p>
      <p className="mt-1 text-heading font-medium tabular-nums text-foreground">{value}%</p>
      <Progress className="mt-3" value={value} />
    </Card>
  );
}
