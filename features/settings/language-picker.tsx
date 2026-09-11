'use client';

import { Check, Globe } from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { persistLocaleCookie, useI18n, useT } from '@/features/i18n/i18n-provider';
import { updateLanguageAction } from '@/features/settings/actions';
import { ORDERED_LOCALES, type Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';

/**
 * Language selection.
 *
 * The cookie is written first so the next server render is already in the new
 * language; the account is updated in the same action. Arabic switches the
 * whole interface to right-to-left.
 */
export function LanguagePicker() {
  const t = useT();
  const { locale } = useI18n();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Locale>(locale);
  const [pending, startTransition] = useTransition();

  const choose = (next: Locale) => {
    setSelected(next);
    persistLocaleCookie(next);

    startTransition(async () => {
      const result = await updateLanguageAction(next);
      if (!result.ok) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      // Reload so the server components re-render in the chosen language.
      window.location.reload();
    });
  };

  return (
    <div className="space-y-3">
      <ul className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('settings.language')}>
        {ORDERED_LOCALES.map((entry) => {
          const active = selected === entry.code;
          return (
            <li key={entry.code}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(entry.code)}
                disabled={pending}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-ruya border px-3.5 py-3 text-start transition-colors',
                  active
                    ? 'border-accent bg-accent-soft text-accent-strong'
                    : 'border-border bg-surface text-foreground hover:border-border-strong',
                )}
              >
                <span className="min-w-0">
                  <span className="block text-small font-medium">{entry.label}</span>
                  <span className="block text-[0.6875rem] text-subtle">
                    {entry.englishLabel} · {entry.direction.toUpperCase()}
                  </span>
                </span>
                {active ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="flex items-center gap-1.5 text-[0.6875rem] text-subtle">
        <Globe className="size-3" aria-hidden="true" />
        {t('onboarding.languageBody')}
      </p>

      {pending ? (
        <Button type="button" variant="ghost" size="sm" disabled>
          {t('common.saving')}
        </Button>
      ) : null}
    </div>
  );
}
