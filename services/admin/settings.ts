import type { SubscriptionTier } from '@prisma/client';

import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';

/**
 * Application settings that an administrator can change without a deploy.
 * `DEFAULTS` is the single source of truth for keys and fallbacks.
 */
export const SETTING_DEFAULTS = {
  freeMonthlyInterpretations: 5,
  plusMonthlyInterpretations: 200,
  maintenanceMode: false,
  registrationEnabled: true,
  shareCardsEnabled: true,
  intuitionModuleEnabled: true,
  symbolExplorerEnabled: true,
  referenceRetrievalEnabled: true,
  dreamReminderAvailable: true,
  supportedLocales: ['en', 'fr', 'ar'] as string[],
  defaultLocale: 'en',
  aiDefaultModel: '',
  aiFallbackModel: '',
  aiTemperature: 0.4,
  aiRetrievalChunkCount: 6,
  aiMaxContextChars: 12_000,
  aiRateLimitPerHour: 20,
  freeTierPriority: false,
  systemNotice: '',
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type SettingValue = (typeof SETTING_DEFAULTS)[SettingKey];

export type AppSettings = {
  [K in SettingKey]: (typeof SETTING_DEFAULTS)[K] extends boolean
    ? boolean
    : (typeof SETTING_DEFAULTS)[K] extends number
      ? number
      : (typeof SETTING_DEFAULTS)[K] extends string[]
        ? string[]
        : string;
};

function coerce<K extends SettingKey>(key: K, value: unknown): AppSettings[K] {
  const fallback = SETTING_DEFAULTS[key];

  if (typeof fallback === 'boolean') {
    return (value === true || value === 'true' || value === 1) as AppSettings[K];
  }
  if (typeof fallback === 'number') {
    const numeric = typeof value === 'number' ? value : Number(value);
    return (Number.isFinite(numeric) ? numeric : fallback) as AppSettings[K];
  }
  if (Array.isArray(fallback)) {
    return (Array.isArray(value) ? value.map((item) => String(item)) : fallback) as AppSettings[K];
  }
  return (typeof value === 'string' ? value : String(fallback)) as AppSettings[K];
}

/** Read every setting, merged over the defaults. */
export async function getAppSettings(): Promise<AppSettings> {
  const rows = await prisma.appSetting.findMany({ select: { key: true, value: true } });
  const stored = new Map(rows.map((row) => [row.key, row.value]));

  const output = {} as AppSettings;
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    const value = stored.get(key);
    // @ts-expect-error — coerce is key-generic and returns the matching type.
    output[key] = value === undefined ? SETTING_DEFAULTS[key] : coerce(key, value);
  }

  return output;
}

export async function getSetting<K extends SettingKey>(key: K): Promise<AppSettings[K]> {
  const row = await prisma.appSetting.findUnique({ where: { key }, select: { value: true } });
  return row === null ? (SETTING_DEFAULTS[key] as AppSettings[K]) : coerce(key, row.value);
}

export async function setSetting(key: SettingKey, value: unknown): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: value as never },
    update: { value: value as never },
  });
}

export async function setSettings(values: Partial<Record<SettingKey, unknown>>): Promise<void> {
  const entries = Object.entries(values);
  if (entries.length === 0) return;

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.appSetting.upsert({
        where: { key },
        create: { key, value: value as never },
        update: { value: value as never },
      }),
    ),
  );
}

/** Resolve the monthly interpretation quota for a tier. */
export async function getInterpretationQuota(tier: SubscriptionTier): Promise<number> {
  const settings = await getAppSettings();
  return tier === 'PLUS'
    ? settings.plusMonthlyInterpretations
    : settings.freeMonthlyInterpretations;
}

export interface FeatureFlagState {
  key: string;
  enabled: boolean;
  description: string;
}

const DEFAULT_FLAGS: Array<{ key: string; enabled: boolean; description: string }> = [
  { key: 'share_cards', enabled: true, description: 'Shareable dream card generation' },
  { key: 'intuition_module', enabled: true, description: 'Intuition and prediction journal' },
  { key: 'symbol_explorer', enabled: true, description: 'Public symbol explorer' },
  { key: 'reference_retrieval', enabled: true, description: 'Ground interpretations in references' },
  { key: 'dream_reminders', enabled: true, description: 'Optional dream reminders' },
  { key: 'voice_input', enabled: true, description: 'Speech-to-text dream entry' },
  { key: 'push_notifications', enabled: false, description: 'Web push delivery' },
  { key: 'subscriptions', enabled: true, description: 'RUYA Plus upgrade surface' },
];

export async function getFeatureFlags(): Promise<FeatureFlagState[]> {
  const rows = await prisma.featureFlag.findMany({
    select: { key: true, enabled: true, description: true },
    orderBy: { key: 'asc' },
  });

  // Fall back to sensible defaults before the seed has run.
  return rows.length > 0 ? rows : DEFAULT_FLAGS;
}

export async function isFeatureEnabled(key: string): Promise<boolean> {
  const flags = await getFeatureFlags();
  return flags.find((flag) => flag.key === key)?.enabled ?? false;
}

export async function setFeatureFlag(
  key: string,
  enabled: boolean,
  description?: string,
): Promise<void> {
  await prisma.featureFlag.upsert({
    where: { key },
    create: { key, enabled, description: description ?? key },
    update: { enabled, ...(description ? { description } : {}) },
  });
}

export function defaultFeatureFlags(): typeof DEFAULT_FLAGS {
  return DEFAULT_FLAGS;
}

/** Effective AI configuration, with environment values as the baseline. */
export async function getAIConfig(): Promise<{
  model: string;
  fallbackModel: string;
  temperature: number;
  retrievalChunkCount: number;
  maxContextChars: number;
  rateLimitPerHour: number;
}> {
  const env = getServerEnv();
  const settings = await getAppSettings();

  return {
    model: settings.aiDefaultModel || env.AI_MODEL,
    fallbackModel: settings.aiFallbackModel || env.AI_FALLBACK_MODEL,
    temperature: settings.aiTemperature,
    retrievalChunkCount: settings.aiRetrievalChunkCount || env.RAG_TOP_K,
    maxContextChars: settings.aiMaxContextChars || env.RAG_MAX_CONTEXT_CHARS,
    rateLimitPerHour: settings.aiRateLimitPerHour || env.RATE_LIMIT_INTERPRETATIONS_PER_HOUR,
  };
}
