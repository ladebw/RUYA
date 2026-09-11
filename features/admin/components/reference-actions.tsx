'use client';

import { useRouter } from 'next/navigation';
import { Power, RefreshCw, Trash2 } from 'lucide-react';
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
import {
  adminDeleteReferenceAction,
  adminIngestReferenceAction,
  adminToggleReferenceAction,
} from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

type Busy = 'toggle' | 'ingest' | 'delete' | null;

/** Enable, re-index and delete controls for a single reference document. */
export function ReferenceActions({
  documentId,
  enabled,
  compact = false,
}: {
  documentId: string;
  enabled: boolean;
  compact?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<Busy>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function toggle() {
    setBusy('toggle');
    const result = await adminToggleReferenceAction(documentId, !enabled);
    setBusy(null);

    if (!result.ok) {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    toast({ title: t('admin.saved'), variant: 'success' });
    router.refresh();
  }

  async function ingest() {
    setBusy('ingest');
    const result = await adminIngestReferenceAction(documentId);
    setBusy(null);

    if (!result.ok) {
      toast({
        title: t('common.somethingWentWrong'),
        description: t('common.tryAgainLater'),
        variant: 'error',
      });
      return;
    }

    toast({ title: t('admin.saved'), variant: 'success' });
    router.refresh();
  }

  async function remove() {
    setBusy('delete');
    const result = await adminDeleteReferenceAction(documentId);
    setBusy(null);
    setConfirmOpen(false);

    if (!result.ok) {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    toast({ title: t('common.delete'), variant: 'success' });
    router.refresh();
  }

  return (
    <div className={compact ? 'flex items-center gap-1.5' : 'flex flex-wrap gap-2'}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={busy === 'toggle'}
        onClick={toggle}
      >
        <Power className="size-3.5" aria-hidden="true" />
        {enabled ? t('settings.maintenance') : t('settings.account')}
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={busy === 'ingest'}
        onClick={ingest}
      >
        <RefreshCw className="size-3.5" aria-hidden="true" />
        {t('progress.references')}
      </Button>

      <Button
        type="button"
        variant="dangerOutline"
        size="sm"
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
        {t('common.delete')}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('common.delete')}</DialogTitle>
            <DialogDescription>{t('dreams.deleteConfirmBody')}</DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" variant="danger" loading={busy === 'delete'} onClick={remove}>
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
