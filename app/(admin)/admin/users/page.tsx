import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import type { SubscriptionTier, UserStatus } from '@prisma/client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/layout/page-header';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { UserFilters } from '@/features/admin/components/user-filters';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils';
import { listUsers } from '@/services/admin/service';

export const metadata: Metadata = { title: 'Users' };

const TIERS = new Set<string>(['FREE', 'PLUS']);
const STATUSES = new Set<string>(['ACTIVE', 'SUSPENDED', 'DELETED']);
const ROLES = new Set<string>(['USER', 'ADMIN']);

type SearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { t, locale } = await getLocaleContext();

  const search = single(params.search).trim();
  const tierParam = single(params.tier).toUpperCase();
  const statusParam = single(params.status).toUpperCase();
  const roleParam = single(params.role).toUpperCase();
  const pageParam = Number.parseInt(single(params.page), 10);

  const tier = TIERS.has(tierParam) ? (tierParam as SubscriptionTier) : null;
  const status = STATUSES.has(statusParam) ? (statusParam as UserStatus) : null;
  const role = ROLES.has(roleParam) ? (roleParam as 'USER' | 'ADMIN') : null;

  const result = await listUsers({
    search: search.length > 0 ? search : undefined,
    tier,
    status,
    role,
    page: Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1,
    pageSize: 25,
  });

  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const hasFilters = search.length > 0 || tier !== null || status !== null || role !== null;

  function pageHref(target: number): string {
    const next = new URLSearchParams();
    if (search.length > 0) next.set('search', search);
    if (tierParam.length > 0) next.set('tier', tierParam);
    if (statusParam.length > 0) next.set('status', statusParam);
    if (roleParam.length > 0) next.set('role', roleParam);
    next.set('page', String(target));
    return `/admin/users?${next.toString()}`;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.users')}
        description={t('admin.aggregateOnly')}
        variant="plain"
        actions={
          <Badge variant="default" size="md">
            {formatNumber(result.total, locale)}
          </Badge>
        }
      />

      <UserFilters
        search={search}
        tier={tierParam}
        status={statusParam}
        role={roleParam}
      />

      {result.users.length > 0 ? (
        <Card variant="default" padding="none" className="overflow-hidden">
          <TableShell caption={t('admin.users')} minWidth="64rem">
            <thead>
              <tr className="border-b border-border bg-surface-sunken">
                <Th>{t('auth.name')}</Th>
                <Th>{t('auth.email')}</Th>
                <Th>{t('settings.account')}</Th>
                <Th>{t('admin.subscriptions')}</Th>
                <Th>{t('settings.maintenance')}</Th>
                <Th>{t('profile.title')}</Th>
                <Th>{t('settings.dreamReminder')}</Th>
                <Th className="text-end">{t('admin.dreams')}</Th>
                <Th className="text-end">{t('admin.interpretationsGenerated')}</Th>
              </tr>
            </thead>
            <tbody>
              {result.users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-border transition-colors last:border-0 hover:bg-surface-sunken"
                >
                  <Td>
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="font-medium text-foreground underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent"
                    >
                      {user.name}
                    </Link>
                  </Td>
                  <Td className="text-muted">{user.email}</Td>
                  <Td>
                    <Badge variant={user.role === 'ADMIN' ? 'accent' : 'default'}>{user.role}</Badge>
                  </Td>
                  <Td>
                    <Badge variant={user.tier === 'PLUS' ? 'accent' : 'outline'}>{user.tier}</Badge>
                  </Td>
                  <Td>
                    <Badge
                      variant={
                        user.status === 'ACTIVE'
                          ? 'success'
                          : user.status === 'SUSPENDED'
                            ? 'danger'
                            : 'default'
                      }
                    >
                      {user.status}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">
                    {formatDate(user.createdAt, locale)}
                  </Td>
                  <Td className="whitespace-nowrap text-muted">
                    {user.lastLoginAt
                      ? formatRelativeTime(user.lastLoginAt, locale)
                      : t('common.none')}
                  </Td>
                  <Td className="text-end tabular-nums">
                    {formatNumber(user._count.dreams, locale)}
                  </Td>
                  <Td className="text-end tabular-nums">
                    {formatNumber(user._count.interpretations, locale)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title={hasFilters ? t('dreams.emptyFilteredTitle') : t('admin.users')}
          description={hasFilters ? t('dreams.emptyFilteredBody') : t('admin.restrictedBody')}
          action={
            hasFilters ? (
              <Button asChild variant="secondary">
                <Link href="/admin/users">{t('dreams.clearFilters')}</Link>
              </Button>
            ) : null
          }
        />
      )}

      {pageCount > 1 ? (
        <nav className="flex items-center justify-between gap-3" aria-label={t('common.next')}>
          <Button asChild variant="secondary" size="sm" disabled={result.page <= 1}>
            <Link href={pageHref(Math.max(1, result.page - 1))}>
              <ChevronLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
              {t('common.back')}
            </Link>
          </Button>

          <p className="text-small tabular-nums text-muted">
            {result.page} / {pageCount}
          </p>

          <Button asChild variant="secondary" size="sm" disabled={result.page >= pageCount}>
            <Link href={pageHref(Math.min(pageCount, result.page + 1))}>
              {t('common.next')}
              <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
