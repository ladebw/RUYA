'use client';

import { useRouter } from 'next/navigation';
import { Crown, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { useState, useTransition } from 'react';
import type { SubscriptionTier, UserStatus } from '@prisma/client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { adminUpdateUserAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

type Role = 'USER' | 'ADMIN';

interface PendingChange {
  input: Record<string, unknown>;
  title: string;
  body: string;
}

/** Confirmation copy is resolved on the client so no key is invented. */
interface ChangeCopy {
  title: string;
  body: string;
}

/**
 * Privileged user operations. Destructive changes ask for confirmation first,
 * and every result is reported with a toast.
 */
export function UserActions({
  userId,
  role,
  tier,
  status,
}: {
  userId: string;
  role: Role;
  tier: SubscriptionTier;
  status: UserStatus;
}) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);
  const [pending, startTransition] = useTransition();

  const confirmCopy: Record<'status' | 'role', ChangeCopy> = {
    status: { title: t('admin.suspend'), body: t('admin.moderationWarning') },
    role: { title: t('admin.demote'), body: t('admin.restrictedBody') },
  };

  function submit(input: Record<string, unknown>) {
    startTransition(async () => {
      const result = await adminUpdateUserAction(userId, input);

      if (!result.ok) {
        toast({
          title: t('common.somethingWentWrong'),
          description: t(result.error ?? 'common.tryAgainLater'),
          variant: 'error',
        });
        return;
      }

      toast({ title: t('admin.saved'), variant: 'success' });
      setPendingChange(null);
      router.refresh();
    });
  }

  function confirm(change: PendingChange) {
    submit(change.input);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === 'SUSPENDED' ? (
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => submit({ status: 'ACTIVE' })}
          >
            <UserCheck className="size-4" aria-hidden="true" />
            {t('admin.unsuspend')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="dangerOutline"
            disabled={pending}
            onClick={() =>
              setPendingChange({
                input: { status: 'SUSPENDED' },
                title: confirmCopy.status.title,
                body: confirmCopy.status.body,
              })
            }
          >
            <UserX className="size-4" aria-hidden="true" />
            {t('admin.suspend')}
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => submit({ tier: tier === 'PLUS' ? 'FREE' : 'PLUS' })}
        >
          <Crown className="size-4" aria-hidden="true" />
          {t('admin.changeTier')}
        </Button>

        {role === 'ADMIN' ? (
          <Button
            type="button"
            variant="dangerOutline"
            disabled={pending}
            onClick={() =>
              setPendingChange({
                input: { role: 'USER' },
                title: confirmCopy.role.title,
                body: confirmCopy.role.body,
              })
            }
          >
            <ShieldOff className="size-4" aria-hidden="true" />
            {t('admin.demote')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => submit({ role: 'ADMIN' })}
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            {t('admin.promote')}
          </Button>
        )}
      </div>

      <Dialog
        open={pendingChange !== null}
        onOpenChange={(open) => {
          if (!open) setPendingChange(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pendingChange?.title ?? ''}</DialogTitle>
            <DialogDescription>{pendingChange?.body ?? ''}</DialogDescription>
          </DialogHeader>

          <div className="rounded-ruya border border-border bg-surface-sunken p-3 text-small text-muted">
            {t('admin.moderationWarning')}
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPendingChange(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => {
                if (pendingChange) confirm(pendingChange);
              }}
            >
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
