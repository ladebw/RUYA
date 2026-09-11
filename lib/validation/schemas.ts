import { z } from 'zod';

import { LOCALES } from '@/lib/i18n/config';

/**
 * Shared validation schemas.
 *
 * The same schema runs in the browser (inline errors) and on the server
 * (authoritative check) so client and server can never disagree.
 */

const email = z
  .string()
  .trim()
  .min(1, 'invalidEmail')
  .max(254)
  .email('invalidEmail')
  .transform((value) => value.toLowerCase());

const password = z
  .string()
  .min(8, 'weakPassword')
  .max(200, 'weakPassword')
  .regex(/[A-Za-z\u0600-\u06ff]/u, 'weakPassword')
  .regex(/\d/u, 'weakPassword');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'invalidCredentials'),
  remember: z.boolean().optional().default(true),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'nameRequired').max(80, 'nameRequired'),
    email,
    password,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'termsRequired' }),
    }),
    locale: z.enum(LOCALES).optional().default('en'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwordMismatch',
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwordMismatch',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'invalidCredentials'),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwordMismatch',
  });

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'nameRequired').max(80, 'nameRequired'),
  image: z.string().trim().url('invalidEmail').max(500).optional().or(z.literal('')),
  locale: z.enum(LOCALES),
  timezone: z.string().trim().min(1).max(64),
  themePreference: z.enum(['AUTOMATIC', 'DAWN', 'DAY', 'DUSK', 'NIGHT']),
  defaultInterpretationStyle: z.enum([
    'BALANCED',
    'TRADITIONAL',
    'PSYCHOLOGICAL',
    'JUNGIAN',
    'SYMBOLIC',
  ]),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const INTERPRETATION_STYLES = [
  'BALANCED',
  'TRADITIONAL',
  'PSYCHOLOGICAL',
  'JUNGIAN',
  'SYMBOLIC',
] as const;

export type InterpretationStyleValue = (typeof INTERPRETATION_STYLES)[number];

export const dreamCreateSchema = z.object({
  title: z.string().trim().max(120).optional().default(''),
  content: z
    .string()
    .trim()
    .min(3, 'tooShort')
    .max(20_000, 'tooLong'),
  dreamDate: z.string().datetime().or(z.string().min(8)).optional(),
  style: z.enum(INTERPRETATION_STYLES).optional().default('BALANCED'),
  source: z.enum(['TEXT', 'VOICE', 'IMAGE']).optional().default('TEXT'),
  language: z.string().max(8).optional().default('en'),
  interpret: z.boolean().optional().default(true),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  moodAfterWaking: z.string().max(60).nullable().optional(),
});

export type DreamCreateInput = z.infer<typeof dreamCreateSchema>;

export const dreamUpdateSchema = z.object({
  title: z.string().trim().max(120).optional(),
  content: z.string().trim().min(3).max(20_000).optional(),
  notes: z.string().max(4000).nullable().optional(),
  isFavorite: z.boolean().optional(),
  recurring: z.boolean().optional(),
  lucid: z.boolean().optional(),
  nightmare: z.boolean().optional(),
  dreamDate: z.string().optional(),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  moodAfterWaking: z.string().max(60).nullable().optional(),
});

export type DreamUpdateInput = z.infer<typeof dreamUpdateSchema>;

export const NOTIFICATION_PREFERENCE_KEYS = [
  'dreamReminderEnabled',
  'weeklyInsightEnabled',
  'recurringPatternEnabled',
  'newReferenceEnabled',
  'subscriptionEnabled',
  'channelInApp',
  'channelEmail',
  'channelPush',
] as const;

export const notificationPreferenceSchema = z.object({
  dreamReminderEnabled: z.boolean().optional(),
  dreamReminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/u, 'invalidTime')
    .optional(),
  weeklyInsightEnabled: z.boolean().optional(),
  recurringPatternEnabled: z.boolean().optional(),
  newReferenceEnabled: z.boolean().optional(),
  subscriptionEnabled: z.boolean().optional(),
  channelInApp: z.boolean().optional(),
  channelEmail: z.boolean().optional(),
  channelPush: z.boolean().optional(),
});

export const privacySettingsSchema = z.object({
  aiPersonalizationEnabled: z.boolean().optional(),
  aiMemoryEnabled: z.boolean().optional(),
  analyticsOptOut: z.boolean().optional(),
  shareCardsEnabled: z.boolean().optional(),
});

export const predictionSchema = z.object({
  statement: z.string().trim().min(4).max(600),
  category: z.string().trim().min(1).max(40),
  confidence: z.number().int().min(0).max(100),
  targetDate: z.string().min(8),
  notes: z.string().max(2000).optional(),
});

export const predictionOutcomeSchema = z.object({
  status: z.enum(['ACCURATE', 'PARTIALLY_ACCURATE', 'INACCURATE', 'UNCLEAR', 'UNRESOLVED']),
  note: z.string().max(1000).optional(),
  reason: z.string().max(500).optional(),
});

export const journalEntrySchema = z.object({
  title: z.string().trim().min(1).max(140),
  content: z.string().trim().min(1).max(10_000),
  kind: z
    .enum(['DREAM_NOTE', 'INTUITION', 'SYNCHRONICITY', 'VISUALIZATION', 'REFLECTION'])
    .default('INTUITION'),
  mood: z.string().max(60).optional(),
  impact: z.number().int().min(0).max(5).optional(),
});

export const onboardingSchema = z.object({
  step: z.number().int().min(0).max(10),
  goals: z.array(z.string().max(60)).max(12).optional(),
  defaultInterpretationStyle: z.enum(INTERPRETATION_STYLES).optional(),
  locale: z.enum(LOCALES).optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
  completed: z.boolean().optional(),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(['USER', 'ADMIN']).optional(),
  tier: z.enum(['FREE', 'PLUS']).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
});

export const adminReferenceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(160),
  publicationYear: z.number().int().min(-2000).max(2100).nullable().optional(),
  tradition: z.enum([
    'CLASSICAL_ARABIC',
    'ISLAMIC',
    'JUNGIAN',
    'FREUDIAN',
    'MODERN_PSYCHOLOGY',
    'MYTHOLOGY',
    'FOLKLORE',
    'CULTURAL',
    'RELIGIOUS',
    'NEUROSCIENCE',
    'GENERAL',
  ]),
  language: z.string().min(2).max(8).default('en'),
  copyrightStatus: z.enum([
    'PUBLIC_DOMAIN',
    'LICENSED',
    'CREATIVE_COMMONS',
    'ORIGINAL_SUMMARY',
    'CURATED_EXCERPT',
  ]),
  license: z.string().max(200).optional(),
  source: z.string().max(300).optional(),
  description: z.string().trim().min(1).max(4000),
  enabled: z.boolean().default(true),
});

export const adminSymbolSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/u, 'invalidSlug'),
  canonicalName: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(4000),
  category: z.string().trim().min(2).max(40),
  aliases: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  languages: z.array(z.string().min(2).max(8)).default(['en']),
});

export const adminSymbolMeaningSchema = z.object({
  tradition: z.enum([
    'CLASSICAL_ARABIC',
    'ISLAMIC',
    'JUNGIAN',
    'FREUDIAN',
    'MODERN_PSYCHOLOGY',
    'MYTHOLOGY',
    'FOLKLORE',
    'CULTURAL',
    'RELIGIOUS',
    'NEUROSCIENCE',
    'GENERAL',
  ]),
  locale: z.string().min(2).max(8).default('en'),
  meaning: z.string().trim().min(4).max(4000),
  positiveThemes: z.array(z.string().max(60)).max(20).default([]),
  negativeThemes: z.array(z.string().max(60)).max(20).default([]),
  contextRules: z.array(z.string().max(200)).max(20).default([]),
  referenceIds: z.array(z.string()).max(40).default([]),
});

export const appSettingSchema = z.object({
  key: z.string().min(1).max(80),
  value: z.unknown(),
});

/** Helper: first error message per field, ready for inline display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const output: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_root';
    if (!(key in output)) output[key] = issue.message;
  }
  return output;
}
