'use client';

import { AlertCircle, Plus } from 'lucide-react';
import { useState, useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { adminCreateReferenceAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';

const TRADITIONS = [
  'CLASSICAL_ARABIC',
  'ISLAMIC',
  'JUNGIAN',
  'FREUDIAN',
  'MODERN_PSYCHOLOGY',
  'MYTHOLOGY',
  'FOLKLORE',
  'CULTURAL',
  'RELIGIOUS',
  'NEUROSCIENCE',
  'GENERAL',
] as const;

const COPYRIGHT_STATUSES = [
  'PUBLIC_DOMAIN',
  'LICENSED',
  'CREATIVE_COMMONS',
  'ORIGINAL_SUMMARY',
  'CURATED_EXCERPT',
] as const;

/**
 * Registers a reference document and, when source text is supplied, ingests it
 * straight away. Only lawfully reusable material may be ingested.
 */
export function ReferenceForm() {
  const t = useT();
  const { toast } = useToast();
  const [state, formAction, pending] = useActionState(adminCreateReferenceAction, EMPTY_FORM_STATE);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(state);

  // Collapse the form and confirm the write once the action reports success.
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setOpen(false);
      toast({ title: t('admin.saved'), variant: 'success' });
    }
  }

  return (
    <div className="rounded-ruya-lg border border-border bg-surface p-4 shadow-ruya-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-subheading font-medium text-foreground">{t('settings.newReference')}</h2>
          <p className="mt-1 text-small text-muted">{t('landing.footerRights')}</p>
        </div>
        <Button type="button" variant="secondary" onClick={() => setOpen((value) => !value)}>
          <Plus className="size-4" aria-hidden="true" />
          {open ? t('common.close') : t('common.more')}
        </Button>
      </div>

      {open ? (
        <form action={formAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          {state.error && Object.keys(state.fieldErrors ?? {}).length === 0 ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong sm:col-span-2"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{t(state.error)}</span>
            </div>
          ) : null}

          <Field
            label={t('interpret.titleLabel')}
            error={state.fieldErrors?.title ? t(state.fieldErrors.title) : undefined}
            className="sm:col-span-2"
          >
            <Input name="title" required maxLength={200} />
          </Field>

          <Field
            label={t('interpretation.confidence')}
            error={state.fieldErrors?.author ? t(state.fieldErrors.author) : undefined}
          >
            <Input name="author" required maxLength={160} />
          </Field>

          <Field
            label={t('profile.memberSince', { date: '' }).trim()}
            error={state.fieldErrors?.publicationYear ? t(state.fieldErrors.publicationYear) : undefined}
          >
            <Input name="publicationYear" type="number" min={-2000} max={2100} inputMode="numeric" />
          </Field>

          <Field
            label={t('symbols.traditionalInterpretations')}
            error={state.fieldErrors?.tradition ? t(state.fieldErrors.tradition) : undefined}
          >
            <Select name="tradition" defaultValue="GENERAL">
              {TRADITIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('settings.language')}
            error={state.fieldErrors?.language ? t(state.fieldErrors.language) : undefined}
          >
            <Input name="language" defaultValue="en" maxLength={8} required />
          </Field>

          <Field
            label={t('auth.agreeToTerms')}
            error={state.fieldErrors?.copyrightStatus ? t(state.fieldErrors.copyrightStatus) : undefined}
          >
            <Select name="copyrightStatus" defaultValue="PUBLIC_DOMAIN">
              {COPYRIGHT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('common.optional')}
            error={state.fieldErrors?.license ? t(state.fieldErrors.license) : undefined}
          >
            <Input name="license" maxLength={200} />
          </Field>

          <Field
            label={t('interpretation.sources')}
            error={state.fieldErrors?.source ? t(state.fieldErrors.source) : undefined}
            className="sm:col-span-2"
          >
            <Input name="source" maxLength={300} />
          </Field>

          <Field
            label={t('settings.newReference')}
            error={state.fieldErrors?.description ? t(state.fieldErrors.description) : undefined}
            className="sm:col-span-2"
          >
            <Textarea name="description" rows={3} required maxLength={4000} />
          </Field>

          <Field
            label={t('admin.viewContent')}
            description={t('admin.moderationWarning')}
            className="sm:col-span-2"
          >
            <Textarea name="text" rows={12} className="font-mono text-small" />
          </Field>

          <div className="flex items-center gap-2.5 sm:col-span-2">
            <Checkbox id="reference-enabled" name="enabled" defaultChecked />
            <label htmlFor="reference-enabled" className="cursor-pointer text-small text-muted">
              {t('subscription.plusFeature1')}
            </label>
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" loading={pending} loadingLabel={t('common.saving')}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
