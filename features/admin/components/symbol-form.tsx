'use client';

import { AlertCircle, Plus } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { adminSaveSymbolAction } from '@/features/admin/actions';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';

const CATEGORIES = [
  'ANIMALS',
  'PEOPLE',
  'PLACES',
  'NATURE',
  'OBJECTS',
  'ACTIONS',
  'COLORS',
  'NUMBERS',
  'BODY',
  'DEATH',
  'BIRTH',
  'TRAVEL',
  'RELATIONSHIPS',
  'RELIGION',
  'WORK',
  'FEAR',
  'WATER',
  'WEATHER',
  'BUILDINGS',
  'TRANSPORTATION',
  'FOOD',
  'CELESTIAL',
  'OTHER',
] as const;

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

export interface SymbolFormInitial {
  slug: string;
  canonicalName: string;
  description: string;
  category: string;
  /** Comma-separated, exactly as the form field expects it. */
  aliases: string;
}

/**
 * Create or edit a symbol. Passing `initial` switches the form into edit mode;
 * the slug is the identity, so it is locked while editing.
 */
export function SymbolForm({ initial }: { initial?: SymbolFormInitial }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(adminSaveSymbolAction, EMPTY_FORM_STATE);
  const [open, setOpen] = useState(initial !== undefined);

  return (
    <div className="rounded-ruya-lg border border-border bg-surface p-4 shadow-ruya-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-subheading font-medium text-foreground">
            {initial ? initial.canonicalName : t('symbols.title')}
          </h2>
          <p className="mt-1 text-small text-muted">{t('symbols.subtitle')}</p>
        </div>

        {initial ? null : (
          <Button type="button" variant="secondary" onClick={() => setOpen((value) => !value)}>
            <Plus className="size-4" aria-hidden="true" />
            {open ? t('common.close') : t('common.more')}
          </Button>
        )}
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

          {state.ok ? (
            <p
              role="status"
              className="rounded-ruya border border-success/30 bg-success-soft p-3 text-small text-foreground sm:col-span-2"
            >
              {t('admin.saved')}
            </p>
          ) : null}

          <Field
            label={t('symbols.overview')}
            error={state.fieldErrors?.slug ? t(state.fieldErrors.slug) : undefined}
          >
            <Input
              name="slug"
              required
              minLength={2}
              maxLength={80}
              pattern="[a-z0-9-]+"
              defaultValue={initial?.slug ?? ''}
              readOnly={initial !== undefined}
              className="font-mono text-small"
            />
          </Field>

          <Field
            label={t('interpret.titleLabel')}
            error={state.fieldErrors?.canonicalName ? t(state.fieldErrors.canonicalName) : undefined}
          >
            <Input
              name="canonicalName"
              required
              minLength={2}
              maxLength={80}
              defaultValue={initial?.canonicalName ?? ''}
            />
          </Field>

          <Field
            label={t('symbols.categories')}
            error={state.fieldErrors?.category ? t(state.fieldErrors.category) : undefined}
          >
            <Select name="category" defaultValue={initial?.category ?? 'OTHER'}>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('symbols.aliases')}
            error={state.fieldErrors?.aliases ? t(state.fieldErrors.aliases) : undefined}
          >
            <Input name="aliases" defaultValue={initial?.aliases ?? ''} maxLength={600} />
          </Field>

          <Field
            label={t('symbols.overview')}
            error={state.fieldErrors?.description ? t(state.fieldErrors.description) : undefined}
            className="sm:col-span-2"
          >
            <Textarea
              name="description"
              rows={4}
              required
              maxLength={4000}
              defaultValue={initial?.description ?? ''}
            />
          </Field>

          <Field
            label={t('interpretation.meaning')}
            error={state.fieldErrors?.meaning ? t(state.fieldErrors.meaning) : undefined}
            className="sm:col-span-2"
          >
            <Textarea name="meaning" rows={4} maxLength={4000} />
          </Field>

          <Field label={t('symbols.traditionalInterpretations')}>
            <Select name="tradition" defaultValue="GENERAL">
              {TRADITIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>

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
