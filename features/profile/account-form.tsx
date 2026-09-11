'use client';

import { Check } from 'lucide-react';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';
import { updateAccountAction } from '@/features/profile/actions';

/** Display name only — RUYA identifies the reader by initials. */
export function AccountForm({ name }: { name: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(updateAccountAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label={t('auth.name')}
        error={state.fieldErrors?.name ? t(state.fieldErrors.name) : undefined}
      >
        <Input name="name" defaultValue={name} required minLength={2} maxLength={80} />
      </Field>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          {t('common.saveChanges')}
        </Button>
        {state.ok ? (
          <p className="flex items-center gap-1.5 text-small text-success">
            <Check className="size-3.5" aria-hidden="true" />
            {t('profile.savedValues')}
          </p>
        ) : null}
      </div>
    </form>
  );
}
