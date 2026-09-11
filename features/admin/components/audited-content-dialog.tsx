'use client';

import { AlertTriangle, Eye, Loader2, ShieldAlert } from 'lucide-react';
import { useEffect, useId, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { adminViewDreamContentAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

const MIN_REASON_LENGTH = 8;

export interface AuditedContentDialogProps {
  /** Controlled dream id. When absent the dialog asks for one. */
  dreamId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Audited access to a single dream's text.
 *
 * The administrator must write a reason of at least eight characters and
 * explicitly acknowledge that the read is recorded before the content can be
 * requested. The server writes the audit entry before returning any text.
 */
export function AuditedContentDialog({ dreamId, open, onOpenChange }: AuditedContentDialogProps) {
  const t = useT();
  const reasonId = useId();
  const dreamFieldId = `${reasonId}-dream`;
  const confirmId = `${reasonId}-confirm`;

  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [targetId, setTargetId] = useState(dreamId ?? '');
  const [content, setContent] = useState<{ title: string; body: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // A freshly opened dialog always starts clean.
  useEffect(() => {
    if (open) {
      setReason('');
      setConfirmed(false);
      setContent(null);
      setError(null);
      setTargetId(dreamId ?? '');
    }
  }, [open, dreamId]);

  const canSubmit =
    targetId.trim().length > 0 && reason.trim().length >= MIN_REASON_LENGTH && confirmed && !pending;

  function submit() {
    if (!canSubmit) return;
    setError(null);

    startTransition(async () => {
      const result = await adminViewDreamContentAction(targetId.trim(), reason.trim());

      if (!result.ok || typeof result.content !== 'string') {
        setError(result.error ?? 'common.somethingWentWrong');
        return;
      }

      setContent({ title: result.title ?? '', body: result.content });
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('admin.viewContent')}</DialogTitle>
          <DialogDescription>{t('admin.aggregateOnly')}</DialogDescription>
        </DialogHeader>

        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-ruya border border-warning/40 bg-warning-soft p-3 text-small text-foreground"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{t('admin.moderationWarning')}</span>
        </div>

        {content ? (
          <div className="space-y-3">
            <p className="ruya-eyebrow">{content.title}</p>
            <div className="max-h-[46dvh] overflow-y-auto rounded-ruya border border-border bg-surface-sunken p-4">
              <p className="ruya-prose whitespace-pre-wrap break-words">{content.body}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {dreamId ? null : (
              <Field label={t('dreams.title')} htmlFor={dreamFieldId}>
                <Input
                  id={dreamFieldId}
                  value={targetId}
                  onChange={(event) => setTargetId(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-small"
                />
              </Field>
            )}

            <Field
              label={t('admin.auditReason')}
              description={`${reason.trim().length}/${MIN_REASON_LENGTH}`}
              htmlFor={reasonId}
            >
              <Textarea
                id={reasonId}
                value={reason}
                rows={3}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
              />
            </Field>

            <div className="flex items-start gap-2.5">
              <Checkbox
                id={confirmId}
                checked={confirmed}
                onCheckedChange={(value) => setConfirmed(value === true)}
                className="mt-0.5"
              />
              <label htmlFor={confirmId} className="cursor-pointer text-small text-muted">
                {t('admin.confirmAuditedAccess')}
              </label>
            </div>

            {error ? (
              <p role="alert" className="text-small font-medium text-danger-strong">
                {t(error)}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {content ? t('common.close') : t('common.cancel')}
          </Button>

          {content ? null : (
            <Button type="button" onClick={submit} disabled={!canSubmit}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldAlert className="size-4" aria-hidden="true" />
              )}
              {t('common.confirm')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Standalone trigger used where an administrator pastes a dream id. */
export function AuditedContentLookup({ className }: { className?: string }) {
  const t = useT();
  const [dreamId, setDreamId] = useState('');
  const [open, setOpen] = useState(false);
  const inputId = useId();

  return (
    <div className={className}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label={t('dreams.title')} htmlFor={inputId} className="min-w-0 flex-1">
          <Input
            id={inputId}
            value={dreamId}
            onChange={(event) => setDreamId(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-small"
          />
        </Field>

        <Button
          type="button"
          variant="dangerOutline"
          onClick={() => setOpen(true)}
          disabled={dreamId.trim().length === 0}
          className="shrink-0"
        >
          <Eye className="size-4" aria-hidden="true" />
          {t('admin.viewContent')}
        </Button>
      </div>

      <p className="mt-2 text-small text-subtle">{t('admin.moderationWarning')}</p>

      <AuditedContentDialog dreamId={dreamId.trim()} open={open} onOpenChange={setOpen} />
    </div>
  );
}
