'use client';

import type { ReactNode } from 'react';

import { ThemeProvider } from '@/features/theme/theme-provider';
import { ThemeDevSwitcher } from '@/features/theme/theme-dev-switcher';
import { clientEnv } from '@/lib/env';

/**
 * Client boundary for the atmosphere provider.
 *
 * The root layout stays a server component and does not read cookies, so the
 * marketing pages remain statically renderable. The account's saved
 * preference is reconciled later by `AccountThemeSync` inside the app shell.
 */
export function ThemeProviderRoot({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      {children}
      {clientEnv.isDevelopment ? <ThemeDevSwitcher /> : null}
    </ThemeProvider>
  );
}
