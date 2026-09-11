'use client';

import { useCallback, useEffect, useRef, useTransition, type ReactNode } from 'react';

import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { updateThemePreferenceAction } from '@/features/settings/actions';
import { useTheme } from '@/features/theme/theme-provider';
import { hasStoredThemePreference, type ThemePreference } from '@/lib/theme';

/**
 * Reconciles the device's atmosphere preference with the account's.
 *
 * Order of precedence, deliberately:
 *   1. the local preference is applied immediately by `ThemeProvider`
 *   2. `accountPreference` is adopted only when this device has none
 *   3. any subsequent change is written back to the account in the background
 *
 * The account request never gates the paint, and a failure only costs the
 * server-side copy — never the experience.
 */
export function AccountThemeSync({
  accountPreference,
  children,
}: {
  accountPreference: ThemePreference;
  children: ReactNode;
}) {
  const { preference, setPreference } = useTheme();
  const { toast } = useToast();
  const t = useT();
  const [, startTransition] = useTransition();

  const reconciled = useRef(false);
  const skippingInitialPersist = useRef(true);
  const lastKnown = useRef<ThemePreference>(accountPreference);

  const persist = useCallback(
    (next: ThemePreference) => {
      if (next === lastKnown.current) return;
      lastKnown.current = next;

      startTransition(async () => {
        const result = await updateThemePreferenceAction(next);
        if (!result.ok) {
          toast({ title: t('theme.label'), description: t('common.save'), variant: 'warning' });
        }
      });
    },
    [t, toast],
  );

  // Adopt the account preference only when nothing is stored on this device.
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;

    if (hasStoredThemePreference()) return;
    if (accountPreference === preference) return;

    setPreference(accountPreference);
  }, [accountPreference, preference, setPreference]);

  // Mirror later changes back to the account.
  useEffect(() => {
    if (skippingInitialPersist.current) {
      skippingInitialPersist.current = false;
      return;
    }
    persist(preference);
  }, [preference, persist]);

  return <>{children}</>;
}
