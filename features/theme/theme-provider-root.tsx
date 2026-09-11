'use client';

import type { ReactNode } from 'react';

import { ThemeProvider } from '@/features/theme/theme-provider';

/**
 * Client boundary for the appearance provider.
 *
 * The root layout stays a server component and does not read cookies, so the
 * marketing pages remain statically renderable. The account's saved choice is
 * reconciled later by `AccountThemeSync` inside the app shell.
 */
export function ThemeProviderRoot({ children }: { children: ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>;
}
