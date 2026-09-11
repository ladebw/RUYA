'use client';

import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { loginAction } from '@/features/auth/actions';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';

export function LoginForm({ next }: { next?: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(loginAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t(state.error)}</span>
        </div>
      ) : null}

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
        error={state.fieldErrors?.password ? t(state.fieldErrors.password) : undefined}
      >
        <Input type="password" name="password" autoComplete="current-password" required />
      </Field>

      <div className="flex items-center justify-between gap-3 pt-1">
        <label className="flex cursor-pointer items-center gap-2.5 text-small text-muted">
          <Checkbox name="remember" defaultChecked />
          {t('auth.rememberMe')}
        </label>

        <Link
          href="/forgot-password"
          className="text-small text-accent-strong underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {t('auth.forgotPassword')}
        </Link>
      </div>

      <Button type="submit" block size="lg" loading={pending} loadingLabel={t('auth.signingIn')}>
        {t('auth.signIn')}
      </Button>
    </form>
  );
}
