'use client';

import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';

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
import { adminPruneSystemAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

/** Prunes expired rate-limit buckets and spent auth tokens. */
export function PruneSystemButton() {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function prune() {
    setBusy(true);
    const result = await adminPruneSystemAction();
    setBusy(false);
    setOpen(false);

    if (!result.ok) {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    toast({
      title: t('admin.saved'),
      description: result.removed === undefined ? undefined : String(result.removed),
      variant: 'success',
    });
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="dangerOutline" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" aria-hidden="true" />
        {t('common.delete')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('common.delete')}</DialogTitle>
            <DialogDescription>{t('common.somethingWentWrong')}</DialogDescription>
          </DialogHeader>

          <p className="rounded-ruya border border-danger/30 bg-danger-soft p-3 text-small text-danger-strong">
            {t('dreams.deleteConfirmBody')}
          </p>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" variant="danger" loading={busy} onClick={prune}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
