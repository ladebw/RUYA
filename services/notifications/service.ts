import type { NotificationType, Prisma } from '@prisma/client';

import { prisma } from '@/db/client';

export async function listNotifications(userId: string, limit = 40) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(100, limit),
  });
}

export async function countUnread(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export async function markRead(userId: string, notificationId: string): Promise<boolean> {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
  return result.count > 0;
}

export async function markAllRead(userId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return result.count;
}

export async function deleteNotification(userId: string, notificationId: string): Promise<boolean> {
  const result = await prisma.notification.deleteMany({
    where: { id: notificationId, userId },
  });
  return result.count > 0;
}

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href?: string | null;
}

/**
 * Create a notification, honouring the user's preferences.
 *
 * If the category is switched off the notification is dropped rather than
 * stored — RUYA does not accumulate unread items the user asked not to receive.
 */
export async function createNotification(input: CreateNotificationInput): Promise<boolean> {
  const preferences = await prisma.notificationPreference.findUnique({
    where: { userId: input.userId },
  });

  if (preferences) {
    const enabled: Record<NotificationType, boolean> = {
      DREAM_REMINDER: preferences.dreamReminderEnabled,
      WEEKLY_INSIGHT: preferences.weeklyInsightEnabled,
      RECURRING_PATTERN: preferences.recurringPatternEnabled,
      NEW_REFERENCE: preferences.newReferenceEnabled,
      SUBSCRIPTION: preferences.subscriptionEnabled,
      SYSTEM: true,
    };

    if (!enabled[input.type] || !preferences.channelInApp) return false;
  }

  await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href ?? null,
    },
  });

  return true;
}

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  dreamReminderEnabled: false,
  dreamReminderTime: '07:30',
  weeklyInsightEnabled: true,
  recurringPatternEnabled: true,
  newReferenceEnabled: false,
  subscriptionEnabled: true,
  channelInApp: true,
  channelEmail: false,
  channelPush: false,
} as const;

export async function getNotificationPreferences(userId: string) {
  const existing = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.notificationPreference.create({
    data: { userId, ...DEFAULT_NOTIFICATION_PREFERENCES },
  });
}

export type NotificationPreferenceInput = Partial<
  Omit<Prisma.NotificationPreferenceUncheckedCreateInput, 'userId' | 'id'>
>;

export async function updateNotificationPreferences(
  userId: string,
  input: NotificationPreferenceInput,
) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...DEFAULT_NOTIFICATION_PREFERENCES, ...input },
    update: input,
  });
}

/**
 * Reminder dispatch.
 *
 * The architecture is complete — preferences are stored per user with their own
 * timezone and time — but delivery needs a scheduler plus Web Push keys, which
 * is listed as an external integration in the README. This function selects the
 * users who would be reminded right now, so a cron job only has to call it.
 */
export async function findDueReminders(now: Date = new Date()): Promise<
  Array<{ userId: string; timezone: string; time: string }>
> {
  const preferences = await prisma.notificationPreference.findMany({
    where: { dreamReminderEnabled: true },
    select: { userId: true, dreamReminderTime: true, user: { select: { timezone: true } } },
  });

  return preferences
    .filter((preference) => isDue(preference.dreamReminderTime, preference.user.timezone, now))
    .map((preference) => ({
      userId: preference.userId,
      timezone: preference.user.timezone,
      time: preference.dreamReminderTime,
    }));
}

function isDue(time: string, timezone: string, now: Date): boolean {
  const [hour, minute] = time.split(':').map(Number);
  if (hour === undefined || minute === undefined) return false;

  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const [localHour, localMinute] = formatter.format(now).split(':').map(Number);
    return localHour === hour && localMinute === minute;
  } catch {
    return false;
  }
}
