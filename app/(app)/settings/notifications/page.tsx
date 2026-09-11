import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { NotificationSettingsForm } from '@/features/settings/settings-forms';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getNotificationPreferences } from '@/services/notifications/service';
import { getFeatureFlags, getSetting } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationSettingsPage() {
  const user = await requireUser('/settings/notifications');
  const { t } = await getLocaleContext();

  const [preferences, flags, remindersAvailable] = await Promise.all([
    getNotificationPreferences(user.id),
    getFeatureFlags(),
    getSetting('dreamReminderAvailable'),
  ]);

  const pushSupported = flags.find((flag) => flag.key === 'push_notifications')?.enabled ?? false;

  return (
    <Container size="narrow" className="space-y-6 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/settings">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('settings.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('settings.title')}
        title={t('settings.notifications')}
        description={t('notifications.subtitle')}
      />

      <NotificationSettingsForm
        initial={{
          dreamReminderEnabled: preferences.dreamReminderEnabled,
          dreamReminderTime: preferences.dreamReminderTime,
          weeklyInsightEnabled: preferences.weeklyInsightEnabled,
          recurringPatternEnabled: preferences.recurringPatternEnabled,
          newReferenceEnabled: preferences.newReferenceEnabled,
          subscriptionEnabled: preferences.subscriptionEnabled,
          channelEmail: preferences.channelEmail,
          channelPush: preferences.channelPush,
        }}
        remindersAvailable={remindersAvailable}
        pushSupported={pushSupported}
      />

      <Card variant="sunken" padding="md">
        <p className="text-[0.6875rem] leading-relaxed text-subtle">
          {t('settings.channelPushHint')}
        </p>
      </Card>
    </Container>
  );
}
