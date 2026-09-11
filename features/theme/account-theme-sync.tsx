'use client';

import { useCallback, useTransition, type ReactNode } from 'react';

import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { updateThemePreferenceAction } from '@/features/settings/actions';
import { ThemeProvider } from '@/features/theme/theme-provider';
import type { ThemeMode } from '@/lib/theme';

/**
 * Bridges the appearance provider to the signed-in account.
 *
 * The local choice is applied immediately by `ThemeProvider`; the account value
 * is only reconciled afterwards, so a slow request never delays the correct
 * appearance being painted.
 */
export function AccountThemeSync({
  accountMode,
  children,
}: {
  accountMode: ThemeMode;
  children: ReactNode;
}) {
  const { toast } = useToast();
  const t = useT();
  const [, startTransition] = useTransition();

  const persist = useCallback(
    (mode: ThemeMode) => {
      startTransition(async () => {
        const result = await updateThemePreferenceAction(mode);
        if (!result.ok) {
          toast({
            title: t('theme.label'),
            description: t('common.save'),
            variant: 'warning',
          });
        }
      });
    },
    [t, toast],
  );

  return (
    <ThemeProvider accountMode={accountMode} onPersistMode={persist}>
      {children}
    </ThemeProvider>
  );
}
