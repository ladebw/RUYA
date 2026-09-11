'use client';

import { useRouter } from 'next/navigation';
import { GitMerge, Trash2 } from 'lucide-react';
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
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { adminDeleteSymbolAction, adminMergeSymbolsAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

/**
 * Merge or delete a symbol. A merge moves every dream reference and alias to
 * the surviving symbol; a delete removes the entry and its meanings.
 */
export function SymbolActions({
  symbolId,
  slug,
  name,
}: {
  symbolId: string;
  slug: string;
  name: string;
}) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTarget, setMergeTarget] = useState('');
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const result = await adminDeleteSymbolAction(symbolId);
    setBusy(false);
    setDeleteOpen(false);

    if (!result.ok) {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    toast({ title: t('common.delete'), variant: 'success' });
    router.refresh();
  }

  async function merge() {
    const target = mergeTarget.trim();
    if (target.length === 0) return;

    setBusy(true);
    const result = await adminMergeSymbolsAction(symbolId, target);
    setBusy(false);

    if (!result.ok) {
      toast({
        title: t('common.somethingWentWrong'),
        description: t('common.tryAgainLater'),
        variant: 'error',
      });
      return;
    }

    toast({ title: t('admin.saved'), variant: 'success' });
    setMergeOpen(false);
    setMergeTarget('');
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button type="button" variant="secondary" size="sm" onClick={() => setMergeOpen(true)}>
        <GitMerge className="size-3.5" aria-hidden="true" />
        {t('symbols.relatedSymbols')}
      </Button>

      <Button
        type="button"
        variant="dangerOutline"
        size="sm"
        onClick={() => setDeleteOpen(true)}
        aria-label={`${t('common.delete')} ${name}`}
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
      </Button>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('common.delete')}</DialogTitle>
            <DialogDescription>{name}</DialogDescription>
          </DialogHeader>

          <p className="rounded-ruya border border-danger/30 bg-danger-soft p-3 text-small text-danger-strong">
            {t('dreams.deleteConfirmBody')}
          </p>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeleteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" variant="danger" loading={busy} onClick={remove}>
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('symbols.relatedSymbols')}</DialogTitle>
            <DialogDescription>{t('symbols.relatedSymbols')}</DialogDescription>
          </DialogHeader>

          <Field label={t('symbols.overview')} description={`${slug} → ${mergeTarget || '…'}`}>
            <Input
              aria-label={slug}
              value={mergeTarget}
              onChange={(event) => setMergeTarget(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-small"
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setMergeOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              loading={busy}
              disabled={mergeTarget.trim().length === 0}
              onClick={merge}
            >
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
