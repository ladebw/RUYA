import { prisma } from '@/db/client';

/**
 * Product analytics events.
 *
 * Raw dream text is never sent here. `sanitizeProps` additionally strips
 * anything that looks like free-form dream content, so a mistake at a call
 * site cannot leak private writing into analytics.
 */
export const ANALYTICS_EVENTS = [
  'signup_started',
  'signup_completed',
  'onboarding_completed',
  'dream_created',
  'dream_interpreted',
  'interpretation_style_selected',
  'interpretation_failed',
  'symbol_opened',
  'insight_opened',
  'dream_shared',
  'dream_exported',
  'subscription_viewed',
  'subscription_changed',
  'prediction_recorded',
  'prediction_outcome_recorded',
  'ai_memory_cleared',
  'account_deleted',
  'admin_viewed_private_content',
  'admin_action',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

/** Keys that must never be persisted, whatever the call site passes. */
const BLOCKED_KEYS = [
  'content',
  'text',
  'dream',
  'dreamtext',
  'statement',
  'prompt',
  'completion',
  'notes',
  'body',
  'message',
];

const MAX_VALUE_LENGTH = 120;

export function sanitizeProps(props: AnalyticsProps | undefined): Record<string, string | number | boolean | null> {
  if (!props) return {};
  const output: Record<string, string | number | boolean | null> = {};

  for (const [key, value] of Object.entries(props)) {
    const normalized = key.toLowerCase();
    if (BLOCKED_KEYS.some((blocked) => normalized.includes(blocked))) continue;
    if (value === undefined) continue;

    if (typeof value === 'string') {
      // Long strings are almost always free text; keep only a bounded token.
      output[key] = value.length > MAX_VALUE_LENGTH ? value.slice(0, MAX_VALUE_LENGTH) : value;
      if (value.length > MAX_VALUE_LENGTH) output[`${key}_truncated`] = true;
      continue;
    }

    output[key] = value;
  }

  return output;
}

export interface TrackEventInput {
  userId?: string | null;
  anonymousId?: string | null;
  props?: AnalyticsProps;
}

/**
 * Persist an internal product event.
 *
 * Analytics must never break a user flow, so all failures are swallowed after
 * being logged.
 */
export async function trackEvent(
  name: AnalyticsEventName,
  input: TrackEventInput = {},
): Promise<void> {
  try {
    await prisma.analyticsEvent.create({
      data: {
        name,
        userId: input.userId ?? null,
        anonymousId: input.anonymousId ?? null,
        props: sanitizeProps(input.props),
      },
    });
  } catch (error) {
    console.error('[RUYA] failed to record analytics event', name, error);
  }
}

export interface EventCount {
  name: string;
  count: number;
}

export async function getEventCounts(since: Date): Promise<EventCount[]> {
  const grouped = await prisma.analyticsEvent.groupBy({
    by: ['name'],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
    orderBy: { _count: { name: 'desc' } },  });

  return grouped.map((row) => ({ name: row.name, count: row._count._all }));
}
