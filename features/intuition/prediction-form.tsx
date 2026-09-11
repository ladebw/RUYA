'use client';

import { Plus } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { useT } from '@/features/i18n/i18n-provider';
import { createPredictionAction } from '@/features/intuition/actions';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';

const CATEGORIES = ['general', 'relationship', 'work', 'family', 'health', 'travel', 'other'];

export function PredictionForm() {
  const t = useT();
  const [state, formAction, pending] = useActionState(createPredictionAction, EMPTY_FORM_STATE);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden="true" />
        {t('intuition.newPrediction')}
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-ruya-lg border border-border bg-surface p-4 shadow-ruya-sm sm:p-5"
    >
      <Field
        label={t('intuition.predictionStatement')}
        error={state.fieldErrors?.statement ? t(state.fieldErrors.statement) : undefined}
      >
        <Textarea
          name="statement"
          required
          minLength={4}
          maxLength={600}
          rows={3}
          placeholder={t('intuition.predictionStatement')}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('intuition.predictionCategory')}>
          <Select name="category" defaultValue="general">
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('intuition.predictionConfidence')}>
          <Input
            name="confidence"
            type="number"
            min={0}
            max={100}
            defaultValue={50}
            inputMode="numeric"
          />
        </Field>

        <Field
          label={t('intuition.predictionTarget')}
          error={state.fieldErrors?.targetDate ? t(state.fieldErrors.targetDate) : undefined}
        >
          <Input name="targetDate" type="date" required />
        </Field>
      </div>

      <Field label={t('intuition.predictionNotes')}>
        <Textarea name="notes" rows={2} maxLength={2000} />
      </Field>

      <p className="text-[0.6875rem] leading-relaxed text-subtle">{t('intuition.disclaimer')}</p>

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
