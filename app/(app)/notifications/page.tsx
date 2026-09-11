import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, BellOff } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader } from '@/components/layout/page-header';
import { MarkAllReadButton } from '@/features/notifications/mark-all-read';
import { getLocaleContext } from '@/lib/i18n/server';
import { cn, formatRelativeTime } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { listNotifications } from '@/services/notifications/service';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const user = await requireUser('/notifications');
  const { t, locale } = await getLocaleContext();

  const notifications = await listNotifications(user.id, 40);
  const unread = notifications.filter((notification) => notification.readAt === null).length;

  return (
    <Container size="narrow" className="space-y-6 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.notifications')}
        title={t('notifications.title')}
        description={t('notifications.subtitle')}
        actions={
          unread > 0 ? (
            <div className="flex items-center gap-2">
              <Badge variant="accent" size="md">
                {t('notifications.unread', { count: unread })}
              </Badge>
              <MarkAllReadButton />
            </div>
          ) : null
        }
      />

      {notifications.length > 0 ? (
        <ul className="space-y-2.5">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <Card
                variant={notification.readAt === null ? 'elevated' : 'default'}
                padding="md"
                className={cn(notification.readAt === null && 'border-accent/30')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {notification.readAt === null ? (
                        <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      ) : null}
                      <h2 className="text-small font-medium text-foreground">{notification.title}</h2>
                    </div>
                    <p className="mt-1 text-small text-muted">{notification.body}</p>
                    <p className="mt-1.5 text-[0.6875rem] text-subtle">
                      {formatRelativeTime(notification.createdAt, locale)}
                    </p>
                  </div>

                  {notification.href ? (
                    <Button asChild variant="ghost" size="sm" className="shrink-0">
                      <Link href={notification.href}>{t('common.continue')}</Link>
                    </Button>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={BellOff}
          title={t('notifications.emptyTitle')}
          description={t('notifications.emptyBody')}
          action={
            <Button asChild variant="secondary">
              <Link href="/settings/notifications">
                <Bell className="size-4" aria-hidden="true" />
                {t('settings.notifications')}
              </Link>
            </Button>
          }
        />
      )}
    </Container>
  );
}
