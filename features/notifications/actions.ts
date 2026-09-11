'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentUser } from '@/services/auth/session';
import {
  deleteNotification,
  markAllRead,
  markRead,
} from '@/services/notifications/service';
import { dismissInsight } from '@/services/insights/service';
import type { FormState } from '@/features/auth/form-state';

export async function markNotificationReadAction(notificationId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const updated = await markRead(user.id, notificationId);
  if (!updated) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/notifications');
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  await markAllRead(user.id);
  revalidatePath('/notifications');
  return { ok: true };
}

export async function deleteNotificationAction(notificationId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const deleted = await deleteNotification(user.id, notificationId);
  if (!deleted) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/notifications');
  return { ok: true };
}

export async function dismissInsightAction(insightId: string): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'auth.errors.sessionExpired' };

  const dismissed = await dismissInsight(user.id, insightId);
  if (!dismissed) return { ok: false, error: 'errors.forbiddenTitle' };

  revalidatePath('/insights');
  revalidatePath('/home');
  return { ok: true };
}
