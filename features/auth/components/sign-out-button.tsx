'use client';

import { LogOut } from 'lucide-react';
import { useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { logoutAction } from '@/features/auth/actions';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

/**
 * Sign out.
 *
 * A full-width secondary action rather than a quiet text link. It sits in its
 * own section, clearly apart from the destructive controls further down.
 */
export function SignOutButton({ className }: { className?: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      block
      loading={pending}
      loadingLabel={t('common.loading')}
      className={cn(className)}
      onClick={() => startTransition(async () => void (await logoutAction()))}
    >
      <LogOut className="size-4" aria-hidden="true" />
      {t('auth.signOut')}
    </Button>
  );
}
