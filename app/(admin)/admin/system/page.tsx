import type { Metadata } from 'next';
import { Activity, Server } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { PageHeader, Section } from '@/components/layout/page-header';
import { PruneSystemButton } from '@/features/admin/components/prune-system-button';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { getSystemHealth } from '@/services/admin/service';
import { getAppSettings } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'System' };

function formatUptime(seconds: number, locale: string): string {
  if (seconds < 60) return `${formatNumber(seconds, locale)} s`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${formatNumber(minutes, locale)} min`;

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return `${formatNumber(hours, locale)} h ${formatNumber(remaining, locale)} min`;
}

export default async function AdminSystemPage() {
  const { t, locale } = await getLocaleContext();
  const [health, settings] = await Promise.all([getSystemHealth(), getAppSettings()]);

  const rows: Array<{ label: string; value: string }> = [
    { label: t('admin.users'), value: formatNumber(health.counts.users, locale) },
    { label: t('admin.dreams'), value: formatNumber(health.counts.dreams, locale) },
    { label: t('interpretation.sources'), value: formatNumber(health.counts.chunks, locale) },
    { label: t('progress.reading'), value: formatNumber(health.counts.pendingDocs, locale) },
    {
      label: t('common.somethingWentWrong'),
      value: formatNumber(health.counts.failedDocs, locale),
    },
    { label: t('settings.limitReachedTitle'), value: formatNumber(health.counts.rateLimits, locale) },
    { label: t('common.loading'), value: health.nodeVersion },
    { label: t('settings.maintenance'), value: health.environment },
    { label: t('common.optional'), value: formatUptime(health.uptimeSeconds, locale) },
    { label: t('settings.clearMemory'), value: `${formatNumber(health.memoryMb, locale)} MB` },
    {
      label: t('settings.maintenance'),
      value: settings.maintenanceMode ? t('common.yes') : t('common.no'),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.system')}
        description={t('admin.aggregateOnly')}
        variant="plain"
        actions={<PruneSystemButton />}
      />

      <Section title={t('admin.system')}>
        <Card variant="default" padding="none" className="overflow-hidden">
          <dl className="divide-y divide-border">
            {rows.map((row, index) => (
              <div
                key={`${row.label}-${index}`}
                className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3"
              >
                <dt className="min-w-0 flex-1 text-small text-muted">{row.label}</dt>
                <dd className="font-mono text-small font-medium text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </Section>

      <Section title={t('legal.helpTitle')}>
        <Card variant="sunken" padding="md" className="space-y-3">
          <div className="flex items-start gap-3">
            <Server className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-small text-muted">{t('admin.aggregateOnly')}</p>
          </div>
          <div className="flex items-start gap-3">
            <Activity className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-small text-muted">{t('settings.clearMemoryHint')}</p>
          </div>
        </Card>
      </Section>
    </div>
  );
}
