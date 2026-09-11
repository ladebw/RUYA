'use client';

import { AlertCircle } from 'lucide-react';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { registerAction } from '@/features/auth/actions';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';
import type { Locale } from '@/lib/i18n/config';

export function RegisterForm({ locale }: { locale: Locale }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(registerAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />

      {state.error && Object.keys(state.fieldErrors ?? {}).length === 0 ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t(state.error)}</span>
        </div>
      ) : null}

      <Field label={t('auth.name')} error={state.fieldErrors?.name ? t(state.fieldErrors.name) : undefined}>
        <Input name="name" autoComplete="name" required minLength={2} maxLength={80} />
      </Field>

      <Field label={t('auth.email')} error={state.fieldErrors?.email ? t(state.fieldErrors.email) : undefined}>
        <Input
          type="email"
          name="email"
          autoComplete="email"
          required
          inputMode="email"
          autoCapitalize="none"
          placeholder="you@example.com"
        />
      </Field>

      <Field
        label={t('auth.password')}
        description={t('auth.errors.weakPassword')}
        error={state.fieldErrors?.password ? t(state.fieldErrors.password) : undefined}
      >
        <Input type="password" name="password" autoComplete="new-password" required minLength={8} />
      </Field>

      <Field
        label={t('auth.confirmPassword')}
        error={state.fieldErrors?.confirmPassword ? t(state.fieldErrors.confirmPassword) : undefined}
      >
        <Input type="password" name="confirmPassword" autoComplete="new-password" required />
      </Field>

      <div className="pt-1">
        <label className="flex cursor-pointer items-start gap-2.5 text-small text-muted">
          <Checkbox name="acceptTerms" required className="mt-0.5" />
          <span>{t('auth.agreeToTerms')}</span>
        </label>
        {state.fieldErrors?.acceptTerms ? (
          <p role="alert" className="mt-1.5 text-small text-danger-strong">
            {t(state.fieldErrors.acceptTerms)}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        block
        size="lg"
        loading={pending}
        loadingLabel={t('common.loading')}
        className="mt-2"
      >
        {t('auth.createAccount')}
      </Button>
    </form>
  );
}
