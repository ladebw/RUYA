'use client';

import Link from 'next/link';
import { CheckCircle2, Mail } from 'lucide-react';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { forgotPasswordAction, resetPasswordAction } from '@/features/auth/actions';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';

export function ForgotPasswordForm() {
  const t = useT();
  const [state, formAction, pending] = useActionState(forgotPasswordAction, EMPTY_FORM_STATE);

  if (state.ok) {
    return (
      <div className="rounded-ruya-lg border border-border bg-surface p-6 text-center shadow-ruya-sm">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-accent/30 bg-accent-soft text-accent-strong">
          <Mail className="size-5" aria-hidden="true" />
        </span>
        <h2 className="ruya-serif mt-4 text-heading text-foreground">{t('auth.resetSentTitle')}</h2>
        <p className="mt-2 text-small text-muted">
          {t('auth.resetSentBody', { email: state.data?.email ?? '' })}
        </p>
        <Button asChild variant="secondary" block className="mt-5">
          <Link href="/login">{t('auth.signIn')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label={t('auth.email')}
        error={state.fieldErrors?.email ? t(state.fieldErrors.email) : undefined}
      >
        <Input type="email" name="email" autoComplete="email" required inputMode="email" />
      </Field>

      <Button type="submit" block size="lg" loading={pending} loadingLabel={t('common.loading')}>
        {t('auth.sendResetLink')}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(resetPasswordAction, EMPTY_FORM_STATE);

  if (state.ok) {
    return (
      <div className="rounded-ruya-lg border border-border bg-surface p-6 text-center shadow-ruya-sm">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-success/30 bg-success-soft text-success">
          <CheckCircle2 className="size-5" aria-hidden="true" />
        </span>
        <h2 className="ruya-serif mt-4 text-heading text-foreground">
          {t('auth.passwordUpdated')}
        </h2>
        <Button asChild block className="mt-5">
          <Link href="/login">{t('auth.signIn')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state.error ? (
        <p role="alert" className="rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong">
          {t(state.error)}
        </p>
      ) : null}

      <Field
        label={t('auth.newPassword')}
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

      <Button type="submit" block size="lg" loading={pending} loadingLabel={t('common.loading')}>
        {t('auth.setNewPassword')}
      </Button>
    </form>
  );
}
