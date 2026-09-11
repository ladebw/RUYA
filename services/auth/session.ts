import { redirect } from 'next/navigation';
import { cache } from 'react';

import { auth } from '@/auth';
import { prisma } from '@/db/client';
import type { Prisma } from '@prisma/client';

/**
 * The only shape of user data that may leave the server.
 * `passwordHash` is deliberately absent and must never be added.
 */
export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  role: true,
  tier: true,
  status: true,
  locale: true,
  timezone: true,
  themePreference: true,
  onboardingStep: true,
  onboardingCompletedAt: true,
  onboardingGoals: true,
  onboardingAnswers: true,
  defaultInterpretationStyle: true,
  aiPersonalizationEnabled: true,
  aiMemoryEnabled: true,
  analyticsOptOut: true,
  shareCardsEnabled: true,
  intuitionModuleEnabled: true,
  emailVerified: true,
  lastLoginAt: true,
  suspendedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type CurrentUser = Prisma.UserGetPayload<{ select: typeof SAFE_USER_SELECT }>;

/**
 * Resolve the signed-in user from the server session.
 *
 * Identity always comes from the verified session cookie — never from a
 * client-supplied id in a URL, body or header. Cached per request so repeated
 * calls in one render tree cost a single query.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user || user.status === 'DELETED') return null;
  return user;
});

export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : '/login');
  }
  if (user.status === 'SUSPENDED') {
    redirect('/suspended');
  }
  return user;
}

/** Administrator-only guard. Used by every /admin route and admin API. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser('/admin');
  if (user.role !== 'ADMIN') {
    redirect('/forbidden');
  }
  return user;
}

export async function isAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === 'ADMIN';
}

/**
 * Ownership guard for user-scoped records.
 *
 * Every dream/journal/prediction query goes through this so a forged id in a
 * URL can never expose another account's data.
 */
export async function assertOwnership(
  userId: string,
  resource: { userId: string } | null,
): Promise<boolean> {
  if (!resource) return false;
  return resource.userId === userId;
}
