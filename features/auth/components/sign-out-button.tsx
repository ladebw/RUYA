'use client';

import { LogOut } from 'lucide-react';
import { useTransition } from 'react';

import { logoutAction } from '@/features/auth/actions';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

/**
 * Sign out via a server action, so Auth.js handles cookie clearing and CSRF on
 * the server rather than through a raw form POST.
 */
export function SignOutButton({ className }: { className?: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => void (await logoutAction()))}
      className={cn(
        'inline-flex items-center gap-1.5 text-small text-muted underline decoration-border underline-offset-4 transition-colors hover:text-foreground disabled:opacity-60',
        className,
      )}
    >
      <LogOut className="size-3.5" aria-hidden="true" />
      {t('auth.signOut')}
    </button>
  );
}
