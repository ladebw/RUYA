import { prisma } from '@/db/client';
import { exportUserDreams, clearDreamMemory } from '@/services/dreams/service';
import { trackEvent } from '@/services/analytics/events';
import type { Locale } from '@/lib/i18n/config';
import type { InterpretationStyle, ThemePreference } from '@prisma/client';

export interface UpdateProfileInput {
  name?: string;
  image?: string | null;
  locale?: Locale;
  timezone?: string;
  themePreference?: ThemePreference;
  defaultInterpretationStyle?: InterpretationStyle;
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.image !== undefined ? { image: input.image || null } : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.themePreference !== undefined ? { themePreference: input.themePreference } : {}),
      ...(input.defaultInterpretationStyle !== undefined
        ? { defaultInterpretationStyle: input.defaultInterpretationStyle }
        : {}),
    },
  });
}

export async function updateThemePreference(
  userId: string,
  themePreference: ThemePreference,
): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { themePreference } });
}

export interface PrivacySettingsInput {
  aiPersonalizationEnabled?: boolean;
  aiMemoryEnabled?: boolean;
  analyticsOptOut?: boolean;
  shareCardsEnabled?: boolean;
}

export async function updatePrivacySettings(
  userId: string,
  input: PrivacySettingsInput,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.aiPersonalizationEnabled !== undefined
        ? { aiPersonalizationEnabled: input.aiPersonalizationEnabled }
        : {}),
      ...(input.aiMemoryEnabled !== undefined ? { aiMemoryEnabled: input.aiMemoryEnabled } : {}),
      ...(input.analyticsOptOut !== undefined ? { analyticsOptOut: input.analyticsOptOut } : {}),
      ...(input.shareCardsEnabled !== undefined ? { shareCardsEnabled: input.shareCardsEnabled } : {}),
    },
  });
}

export async function updateOnboarding(
  userId: string,
  input: {
    step?: number;
    goals?: string[];
    answers?: Record<string, unknown>;
    defaultInterpretationStyle?: InterpretationStyle;
    locale?: Locale;
    completed?: boolean;
  },
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.step !== undefined ? { onboardingStep: input.step } : {}),
      ...(input.goals !== undefined ? { onboardingGoals: input.goals } : {}),
      ...(input.answers !== undefined ? { onboardingAnswers: input.answers as never } : {}),
      ...(input.defaultInterpretationStyle !== undefined
        ? { defaultInterpretationStyle: input.defaultInterpretationStyle }
        : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.completed ? { onboardingCompletedAt: new Date() } : {}),
    },
  });

  if (input.completed) {
    await trackEvent('onboarding_completed', {
      userId,
      props: { goals: (input.goals ?? []).join(','), style: input.defaultInterpretationStyle ?? '' },
    });
  }
}

/** Removes stored embeddings and similarity links (the AI-memory control). */
export async function clearUserMemory(userId: string): Promise<number> {
  const removed = await clearDreamMemory(userId);
  await prisma.insight.deleteMany({ where: { userId } });
  await trackEvent('ai_memory_cleared', { userId });
  return removed;
}

export interface AccountExport {
  exportedAt: string;
  account: {
    id: string;
    name: string;
    email: string;
    locale: string;
    timezone: string;
    themePreference: string;
    createdAt: string;
  };
  dreams: Awaited<ReturnType<typeof exportUserDreams>>;
  journalEntries: Array<{
    title: string;
    content: string;
    kind: string;
    occurredAt: string;
  }>;
  predictions: Array<{
    statement: string;
    category: string;
    confidence: number;
    targetDate: string;
    outcome: string;
  }>;
}

/** Complete data export for the data-portability control. */
export async function exportAccount(userId: string): Promise<AccountExport | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      locale: true,
      timezone: true,
      themePreference: true,
      createdAt: true,
    },
  });

  if (!user) return null;

  const [dreams, journalEntries, predictions] = await Promise.all([
    exportUserDreams(userId),
    prisma.journalEntry.findMany({
      where: { userId },
      select: { title: true, content: true, kind: true, occurredAt: true },
      orderBy: { occurredAt: 'desc' },
    }),
    prisma.prediction.findMany({
      where: { userId },
      select: {
        statement: true,
        category: true,
        confidence: true,
        targetDate: true,
        outcome: true,
      },
      orderBy: { targetDate: 'desc' },
    }),
  ]);

  await trackEvent('dream_exported', { userId, props: { dreams: dreams.length } });

  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      name: user.name,
      email: user.email,
      locale: user.locale,
      timezone: user.timezone,
      themePreference: user.themePreference,
      createdAt: user.createdAt.toISOString(),
    },
    dreams,
    journalEntries: journalEntries.map((entry) => ({
      title: entry.title,
      content: entry.content,
      kind: entry.kind,
      occurredAt: entry.occurredAt.toISOString(),
    })),
    predictions: predictions.map((prediction) => ({
      statement: prediction.statement,
      category: prediction.category,
      confidence: prediction.confidence,
      targetDate: prediction.targetDate.toISOString(),
      outcome: prediction.outcome,
    })),
  };
}

/**
 * Permanent account deletion.
 *
 * Everything user-owned cascades from the User row, so a single delete is
 * complete — but the confirmation must be explicit and is checked server-side.
 */
export async function deleteAccount(
  userId: string,
  confirmation: string,
): Promise<{ ok: boolean; reason?: 'confirmation_mismatch' | 'not_found' }> {
  if (confirmation.trim().toUpperCase() !== 'DELETE') {
    return { ok: false, reason: 'confirmation_mismatch' };
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return { ok: false, reason: 'not_found' };

  await trackEvent('account_deleted', { userId });

  // Analytics rows keep the event but drop the link so nothing is traceable.
  await prisma.analyticsEvent.updateMany({
    where: { userId },
    data: { userId: null },
  });

  await prisma.user.delete({ where: { id: userId } });

  return { ok: true };
}
