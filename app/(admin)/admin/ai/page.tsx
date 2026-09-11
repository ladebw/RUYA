import type { Metadata } from 'next';
import { AlertTriangle, Cpu, KeyRound, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatCurrency, formatNumber, formatRelativeTime } from '@/lib/utils';
import { getAIStats } from '@/services/admin/service';
import { getAIConfig } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'AI' };

export default async function AdminAIPage() {
  const { t, locale } = await getLocaleContext();
  const [stats, config] = await Promise.all([getAIStats(30), getAIConfig()]);

  const configRows: Array<{ label: string; value: string }> = [
    { label: t('interpretation.generatedBy', { model: '' }).trim(), value: config.model },
    { label: t('common.optional'), value: config.fallbackModel },
    { label: t('interpretation.confidence'), value: String(config.temperature) },
    { label: t('admin.references'), value: String(config.retrievalChunkCount) },
    { label: t('search.placeholder'), value: String(config.maxContextChars) },
    { label: t('settings.limitReachedTitle'), value: String(config.rateLimitPerHour) },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.ai')}
        description={t('admin.aggregateOnly')}
        variant="plain"
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={t('admin.aiRequests')} value={formatNumber(stats.totals.requests, locale)} />
        <Metric
          label={t('admin.tokensConsumed')}
          value={formatNumber(
            stats.totals.inputTokens + stats.totals.outputTokens + stats.totals.cachedTokens,
            locale,
          )}
        />
        <Metric
          label={t('admin.estimatedCost')}
          value={formatCurrency(stats.totals.estimatedCostUsd, locale)}
        />
        <Metric
          label={t('common.somethingWentWrong')}
          value={formatNumber(stats.totals.errors, locale)}
        />
      </section>

      <Section title={t('admin.ai')} description={t('insights.windowLast30')}>
        {stats.byProviderModel.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('admin.ai')} minWidth="64rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th>{t('admin.ai')}</Th>
                  <Th className="text-end">{t('admin.aiRequests')}</Th>
                  <Th className="text-end">{t('interpret.progress')}</Th>
                  <Th className="text-end">{t('interpretation.summary')}</Th>
                  <Th className="text-end">{t('common.saved')}</Th>
                  <Th className="text-end">{t('common.optional')}</Th>
                  <Th className="text-end">{t('common.somethingWentWrong')}</Th>
                  <Th className="text-end">{t('admin.estimatedCost')}</Th>
                </tr>
              </thead>
              <tbody>
                {stats.byProviderModel.map((row) => (
                  <tr
                    key={`${row.provider}:${row.model}`}
                    className="border-b border-border last:border-0"
                  >
                    <Td>
                      <span className="flex flex-col">
                        <span className="font-medium text-foreground">{row.model}</span>
                        <span className="text-small text-subtle">{row.provider}</span>
                      </span>
                    </Td>
                    <Td className="text-end tabular-nums">{formatNumber(row.requests, locale)}</Td>
                    <Td className="text-end tabular-nums">{formatNumber(row.inputTokens, locale)}</Td>
                    <Td className="text-end tabular-nums">{formatNumber(row.outputTokens, locale)}</Td>
                    <Td className="text-end tabular-nums">{formatNumber(row.cachedTokens, locale)}</Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(row.averageLatencyMs, locale)} ms
                    </Td>
                    <Td className="text-end tabular-nums">{formatNumber(row.errors, locale)}</Td>
                    <Td className="text-end tabular-nums">
                      {formatCurrency(row.estimatedCostUsd, locale)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        ) : (
          <EmptyState
            icon={Sparkles}
            title={t('insights.emptyTitle')}
            description={t('insights.emptyBody')}
          />
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('admin.settings')} description={t('settings.pushUnsupported')}>
          <Card variant="default" padding="none" className="overflow-hidden">
            <dl className="divide-y divide-border">
              {configRows.map((row, index) => (
                <div key={`${row.label}-${index}`} className="flex items-baseline gap-4 px-4 py-3">
                  <dt className="min-w-0 flex-1 text-small text-muted">{row.label}</dt>
                  <dd className="text-small font-medium tabular-nums text-foreground">
                    {row.value.length > 0 ? row.value : t('common.none')}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card variant="sunken" padding="md" className="mt-4 flex items-start gap-3">
            <KeyRound className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-small text-muted">{t('settings.aiMemoryHint')}</p>
          </Card>

          <Card variant="sunken" padding="md" className="mt-3 flex items-start gap-3">
            <Cpu className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-small text-muted">{t('settings.clearMemoryHint')}</p>
          </Card>
        </Section>

        <Section title={t('profile.help')} description={t('insights.windowLast30')}>
          {stats.recentErrors.length > 0 ? (
            <ul className="space-y-3">
              {stats.recentErrors.map((error) => (
                <li key={error.id}>
                  <Card variant="default" padding="md" className="space-y-2 border-danger/30">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="danger" size="sm">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        {error.provider}
                      </Badge>
                      <span className="text-small font-medium text-foreground">{error.model}</span>
                      <span className="ms-auto text-small text-subtle">
                        {formatRelativeTime(error.createdAt, locale)}
                      </span>
                    </div>
                    <p className="break-words text-small text-muted">
                      {error.error && error.error.length > 0 ? error.error : t('common.none')}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Sparkles}
              title={t('admin.saved')}
              description={t('insights.statsNote')}
              size="sm"
            />
          )}
        </Section>
      </div>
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
