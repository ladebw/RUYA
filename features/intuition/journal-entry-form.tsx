'use client';

import { Plus } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';
import { createJournalEntryAction } from '@/features/intuition/actions';

export interface JournalEntryFormProps {
  /** Pre-selects the entry kind, e.g. INTUITION or SYNCHRONICITY. */
  kind?: 'DREAM_NOTE' | 'INTUITION' | 'SYNCHRONICITY' | 'VISUALIZATION' | 'REFLECTION';
  cta?: string;
  /** Shows the "how much it struck you" control used for synchronicities. */
  showImpact?: boolean;
}

export function JournalEntryForm({ kind = 'INTUITION', cta, showImpact = false }: JournalEntryFormProps) {
  const t = useT();
  const [state, formAction, pending] = useActionState(createJournalEntryAction, EMPTY_FORM_STATE);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden="true" />
        {cta ?? t('intuition.newEntry')}
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-ruya-lg border border-border bg-surface p-4 shadow-ruya-sm sm:p-5"
    >
      <input type="hidden" name="kind" value={kind} />

      <Field
        label={t('intuition.entryTitle')}
        error={state.fieldErrors?.title ? t(state.fieldErrors.title) : undefined}
      >
        <Input name="title" required maxLength={140} />
      </Field>

      <Field
        label={showImpact ? t('intuition.synchronicityBody') : t('intuition.entryBody')}
        error={state.fieldErrors?.content ? t(state.fieldErrors.content) : undefined}
      >
        <Textarea name="content" required rows={4} maxLength={10_000} />
      </Field>

      {showImpact ? (
        <Field label={t('intuition.impact')}>
          <Select name="impact" defaultValue="3">
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}/5
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Field label={t('dreams.moodAfterWaking')} description={t('common.optional')}>
        <Input name="mood" maxLength={60} />
      </Field>

      <div className="flex gap-2">
        <Button type="submit" loading={pending}>
          {t('common.save')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  );
}
