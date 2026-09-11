import type { Metadata } from 'next';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/primitives';
import { PageHeader, Section } from '@/components/layout/page-header';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils';
import { getSubscriptionBreakdown } from '@/services/admin/service';
import { getAppSettings } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'Subscriptions' };

export default async function AdminSubscriptionsPage() {
  const { t, locale } = await getLocaleContext();
  const [breakdown, settings] = await Promise.all([getSubscriptionBreakdown(), getAppSettings()]);

  const tierTotal = breakdown.byTier.reduce((sum, row) => sum + row.count, 0);
  const statusTotal = breakdown.byStatus.reduce((sum, row) => sum + row.count, 0);
  const peakStatus = breakdown.byStatus.reduce((highest, row) => Math.max(highest, row.count), 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.subscriptions')}
        description={t('subscription.notConfigured')}
        variant="plain"
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label={t('subscription.freeFeature1Value', { limit: settings.freeMonthlyInterpretations })}
          value={formatNumber(settings.freeMonthlyInterpretations, locale)}
        />
        <Metric
          label={t('subscription.plusFeature1Value', { limit: settings.plusMonthlyInterpretations })}
          value={formatNumber(settings.plusMonthlyInterpretations, locale)}
        />
        <Metric label={t('admin.subscriptions')} value={formatNumber(tierTotal, locale)} />
        <Metric label={t('subscription.currentPlan')} value={formatNumber(statusTotal, locale)} />
      </section>

      <Card variant="sunken" padding="md">
        <p className="text-small text-muted">{t('subscription.notConfigured')}</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('subscription.currentPlan')}>
          <Card variant="default" padding="md">
            {breakdown.byTier.length > 0 ? (
              <ul className="space-y-3">
                {breakdown.byTier.map((row) => (
                  <li key={row.tier} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-small font-medium text-foreground">{row.tier}</span>
                        <span className="text-small tabular-nums text-muted">{row.count}</span>
                      </span>
                      <Progress
                        className="mt-1.5"
                        value={tierTotal === 0 ? 0 : (row.count / tierTotal) * 100}
                      />
                    </span>
                    <Badge variant={row.tier === 'PLUS' ? 'accent' : 'outline'}>{row.tier}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CreditCard}
                title={t('home.emptySymbolsTitle')}
                description={t('subscription.notConfigured')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>

        <Section title={t('settings.subscriptionNotices')}>
          <Card variant="default" padding="md">
            {breakdown.byStatus.length > 0 ? (
              <ul className="space-y-3">
                {breakdown.byStatus.map((row) => (
                  <li key={row.status} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-small font-medium text-foreground">{row.status}</span>
                        <span className="text-small tabular-nums text-muted">{row.count}</span>
                      </span>
                      <Progress
                        className="mt-1.5"
                        value={peakStatus === 0 ? 0 : (row.count / peakStatus) * 100}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CreditCard}
                title={t('notifications.emptyTitle')}
                description={t('subscription.notConfigured')}
                size="sm"
                variant="plain"
              />
            )}
          </Card>
        </Section>
      </div>

      <Section title={t('admin.users')} description={t('insights.windowLast30')}>
        {breakdown.recent.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('admin.subscriptions')} minWidth="56rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th>{t('auth.name')}</Th>
                  <Th>{t('auth.email')}</Th>
                  <Th>{t('subscription.currentPlan')}</Th>
                  <Th>{t('settings.subscriptionNotices')}</Th>
                  <Th>{t('common.optional')}</Th>
                  <Th>{t('profile.memberSince', { date: '' }).trim()}</Th>
                  <Th>{t('common.edit')}</Th>
                </tr>
              </thead>
              <tbody>
                {breakdown.recent.map((subscription) => (
                  <tr
                    key={subscription.id}
                    className="border-b border-border transition-colors last:border-0 hover:bg-surface-sunken"
                  >
                    <Td>
                      <Link
                        href={`/admin/users/${subscription.user.id}`}
                        className="font-medium text-foreground underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent"
                      >
                        {subscription.user.name}
                      </Link>
                    </Td>
                    <Td className="text-muted">{subscription.user.email}</Td>
                    <Td>
                      <Badge variant={subscription.tier === 'PLUS' ? 'accent' : 'outline'}>
                        {subscription.tier}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge
                        variant={subscription.status === 'ACTIVE' ? 'success' : 'warning'}
                      >
                        {subscription.status}
                      </Badge>
                    </Td>
                    <Td className="text-muted">{subscription.provider ?? t('common.none')}</Td>
                    <Td className="whitespace-nowrap text-muted">
                      {formatDate(subscription.startedAt, locale)}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">
                      {formatRelativeTime(subscription.updatedAt, locale)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        ) : (
          <EmptyState
            icon={CreditCard}
            title={t('notifications.emptyTitle')}
            description={t('subscription.notConfigured')}
          />
        )}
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
