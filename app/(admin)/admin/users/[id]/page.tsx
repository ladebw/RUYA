import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookMarked, Moon, Sparkles, UserX, type LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { AuditedContentDialogTrigger } from '@/features/admin/components/audited-content-dialog-trigger';
import { UserActions } from '@/features/admin/components/user-actions';
import { getLocaleContext } from '@/lib/i18n/server';
import { parseThemePreference } from '@/lib/theme/preference-map';
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils';
import { getAdminUserDetail } from '@/services/admin/service';

export const metadata: Metadata = { title: 'User' };

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAdminUserDetail(id);
  const { t, locale } = await getLocaleContext();

  if (!user) notFound();

  const profileRows: Array<{ label: string; value: string }> = [
    { label: t('auth.name'), value: user.name },
    { label: t('auth.email'), value: user.email },
    { label: t('settings.language'), value: user.locale },
    { label: t('profile.timezone'), value: user.timezone },
    { label: t('theme.label'), value: parseThemePreference(user.themePreference) },
    { label: t('profile.memberSince', { date: formatDate(user.createdAt, locale) }), value: '' },
    {
      label: t('auth.verifyEmailTitle'),
      value: user.emailVerified ? formatDate(user.emailVerified, locale) : t('common.no'),
    },
    {
      label: t('onboarding.finishTitle'),
      value: user.onboardingCompletedAt
        ? formatDate(user.onboardingCompletedAt, locale)
        : t('common.no'),
    },
    {
      label: t('settings.maintenance'),
      value: user.suspendedAt ? formatDate(user.suspendedAt, locale) : t('common.none'),
    },
  ];
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ms-2">
          <Link href="/admin/users">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            {t('admin.users')}
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow={t('admin.users')}
        title={user.name}
        description={user.email}
        variant="plain"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user.role === 'ADMIN' ? 'accent' : 'default'} size="md">
              {user.role}
            </Badge>
            <Badge variant={user.tier === 'PLUS' ? 'accent' : 'outline'} size="md">
              {user.tier}
            </Badge>
            <Badge
              variant={
                user.status === 'ACTIVE'
                  ? 'success'
                  : user.status === 'SUSPENDED'
                    ? 'danger'
                    : 'default'
              }
              size="md"
            >
              {user.status}
            </Badge>
          </div>
        }
      />

      <Card variant="elevated" padding="md" className="border-accent/30 bg-accent-soft">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <UserX className="size-4 shrink-0 text-accent-strong" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-small text-accent-strong">{t('admin.aggregateOnly')}</p>
          <AuditedContentDialogTrigger />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title={t('profile.title')}>
          <Card variant="default" padding="none" className="overflow-hidden">
            <dl className="divide-y divide-border">
              {profileRows.map((row) => (
                <div key={row.label} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3">
                  <dt className="min-w-0 flex-1 text-small text-muted">{row.label}</dt>
                  {row.value.length > 0 ? (
                    <dd className="text-small font-medium text-foreground">{row.value}</dd>
                  ) : null}
                </div>
              ))}
            </dl>
          </Card>
        </Section>

        <Section title={t('settings.account')}>
          <div className="space-y-4">
            <UserActions
              userId={user.id}
              role={user.role}
              tier={user.tier}
              status={user.status}
            />

            <div className="grid grid-cols-3 gap-3">
              <MiniStat
                icon={Moon}
                label={t('admin.dreams')}
                value={formatNumber(user._count.dreams, locale)}
              />
              <MiniStat
                icon={Sparkles}
                label={t('admin.interpretationsGenerated')}
                value={formatNumber(user._count.interpretations, locale)}
              />
              <MiniStat
                icon={BookMarked}
                label={t('nav.journal')}
                value={formatNumber(user._count.journalEntries, locale)}
              />
            </div>
          </div>
        </Section>
      </div>

      <Section title={t('profile.subscription')}>
        {user.subscription ? (
          <Card variant="default" padding="md">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent" size="md">
                {user.subscription.tier}
              </Badge>
              <Badge variant="default" size="md">
                {user.subscription.status}
              </Badge>
              <span className="text-small text-muted">
                {formatDate(user.subscription.startedAt, locale)}
              </span>
              {user.subscription.currentPeriodEnd ? (
                <span className="text-small text-muted">
                  {t('insights.windowLast30')} ·{' '}
                  {formatDate(user.subscription.currentPeriodEnd, locale)}
                </span>
              ) : null}
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={BookMarked}
            title={t('subscription.notConfigured')}
            description={t('admin.aggregateOnly')}
            size="sm"
          />
        )}
      </Section>

      <Section title={t('subscription.usage')}>
        {user.usageRecords.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse">
                <caption className="sr-only">{t('subscription.usage')}</caption>
                <thead>
                  <tr className="border-b border-border bg-surface-sunken">
                    <th scope="col" className="px-4 py-3 text-start text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('subscription.usage')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-start text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('common.optional')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('common.all')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end text-micro font-medium uppercase tracking-[0.09em] text-subtle">
                      {t('common.edit')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {user.usageRecords.map((record) => (
                    <tr key={record.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-small font-medium text-foreground">
                        {record.kind}
                      </td>
                      <td className="px-4 py-3 text-small tabular-nums text-muted">{record.period}</td>
                      <td className="px-4 py-3 text-end text-small tabular-nums text-foreground">
                        {formatNumber(record.count, locale)}
                      </td>
                      <td className="px-4 py-3 text-end text-small text-muted">
                        {formatRelativeTime(record.updatedAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={Sparkles}
            title={t('subscription.usage')}
            description={t('admin.aggregateOnly')}
            size="sm"
          />
        )}
      </Section>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <Card variant="default" padding="sm" className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-subtle">
        <Icon className="size-3.5" aria-hidden="true" />
        <span className="ruya-eyebrow">{label}</span>
      </span>
      <span className="text-subheading font-medium tabular-nums text-foreground">{value}</span>
    </Card>
  );
}
