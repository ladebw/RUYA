/**
 * Public (browser-safe) configuration.
 * Only `NEXT_PUBLIC_*` values may appear here — Next.js inlines them into the
 * client bundle.
 */

function publicValue(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export const clientEnv = {
  appUrl: publicValue(process.env.NEXT_PUBLIC_APP_URL, 'http://localhost:3000'),
  appName: publicValue(process.env.NEXT_PUBLIC_APP_NAME, 'RUYA'),
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV !== 'production',
} as const;

export type ClientEnv = typeof clientEnv;
