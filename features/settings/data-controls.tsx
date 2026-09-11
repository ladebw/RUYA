'use client';

import { AlertTriangle, Download, Trash2 } from 'lucide-react';
import { useActionState, useEffect, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';
import { deleteAccountAction, exportDataAction } from '@/features/settings/actions';

/**
 * Privacy and data controls.
 *
 * Two things only: take your writing with you, or remove the account entirely.
 * The technical AI-personalisation controls that used to sit here were removed
 * with the settings screens that hosted them.
 */

/** Download a complete JSON archive of the account. */
export function ExportDataCard() {
  const t = useT();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const onExport = () => {
    startTransition(async () => {
      const result = await exportDataAction();
      if (!result.ok || !result.payload) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }

      const blob = new Blob([result.payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ruya-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);

      toast({ title: t('settings.exportReady'), variant: 'success' });
    });
  };

  return (
    <Card variant="default" padding="lg">
      <div className="flex items-center gap-2.5">
        <Download className="size-4 text-accent-strong" aria-hidden="true" />
        <h3 className="text-subheading font-medium text-foreground">
          {t('settings.exportData')}
        </h3>
      </div>
      <p className="mt-2.5 text-small text-muted">{t('settings.exportHint')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={onExport} loading={pending}>
          {t('settings.exportData')}
        </Button>
        <Button asChild variant="secondary">
          <a href="/api/account/export" download>
            {t('common.download')}
          </a>
        </Button>
      </div>
    </Card>
  );
}

/** Permanent account deletion, requiring an explicit typed confirmation. */
export function DeleteAccountCard() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(deleteAccountAction, EMPTY_FORM_STATE);

  // The account is gone; leave the app shell rather than render a broken page.
  useEffect(() => {
    if (state.ok && state.data?.next) {
      window.location.assign(state.data.next);
    }
  }, [state]);

  return (
    <Card variant="default" padding="lg" className="border-danger/30">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="size-4 text-danger-strong" aria-hidden="true" />
        <h3 className="text-subheading font-medium text-foreground">
          {t('settings.deleteAccountTitle')}
        </h3>
      </div>
      <p className="mt-2.5 text-small text-muted">{t('settings.deleteAccountBody')}</p>

      <Button type="button" variant="dangerOutline" className="mt-4" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" aria-hidden="true" />
        {t('settings.deleteAccount')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent placement="center">
          <DialogHeader>
            <DialogTitle>{t('settings.deleteAccountTitle')}</DialogTitle>
            <DialogDescription>{t('settings.deleteAccountBody')}</DialogDescription>
          </DialogHeader>

          <form action={formAction} className="space-y-4">
            <Field
              label={t('settings.deleteAccountConfirm')}
              error={state.fieldErrors?.confirmation ? t(state.fieldErrors.confirmation) : undefined}
            >
              <Input name="confirmation" required autoComplete="off" placeholder="DELETE" />
            </Field>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  {t('common.cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" variant="danger" loading={pending}>
                {t('settings.deleteAccountCta')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
