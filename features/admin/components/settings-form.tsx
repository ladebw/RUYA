'use client';

import { useRouter } from 'next/navigation';
import { AlertCircle, Save } from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { adminSaveSettingsAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

/**
 * Mirrors `SETTING_DEFAULTS` from `services/admin/settings.ts`.
 *
 * The form is a client component, so it cannot import that server module (it
 * reaches Prisma). The sentinel value is read only to decide which control to
 * render — booleans become switches, numbers numeric inputs, arrays a
 * comma-separated list, and everything else a text input.
 */
const SETTING_SHAPE = {
  freeMonthlyInterpretations: 0,
  plusMonthlyInterpretations: 0,
  maintenanceMode: false,
  registrationEnabled: true,
  shareCardsEnabled: true,
  intuitionModuleEnabled: true,
  symbolExplorerEnabled: true,
  referenceRetrievalEnabled: true,
  dreamReminderAvailable: true,
  supportedLocales: [] as string[],
  defaultLocale: '',
  aiDefaultModel: '',
  aiFallbackModel: '',
  aiTemperature: 0,
  aiRetrievalChunkCount: 0,
  aiMaxContextChars: 0,
  aiRateLimitPerHour: 0,
  freeTierPriority: false,
  systemNotice: '',
} as const;

type SettingKey = keyof typeof SETTING_SHAPE;

export type SettingsValues = Record<SettingKey, unknown>;

const SETTING_KEYS = Object.keys(SETTING_SHAPE) as SettingKey[];

/** The two settings an operator reaches for in a hurry. */
const PROMINENT: SettingKey[] = ['maintenanceMode', 'registrationEnabled'];

/** `maintenanceMode` → `Maintenance mode`. */
function humanize(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

function toStringValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map((item) => String(item)).join(', ');
  return '';
}

function toNumberValue(value: unknown): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string' && value.trim().length > 0) return value;
  return '';
}

/**
 * Renders one control per setting key. Booleans become switches, numbers become
 * numeric inputs, `supportedLocales` becomes a comma-separated list and
 * everything else is a text input.
 */
export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [values, setValues] = useState<SettingsValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function setValue(key: SettingKey, value: unknown) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit() {
    setError(null);

    startTransition(async () => {
      const result = await adminSaveSettingsAction(values);

      if (!result.ok) {
        setError(result.error ?? 'common.somethingWentWrong');
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }

      toast({ title: t('admin.saved'), variant: 'success' });
      router.refresh();
    });
  }

  const rest = SETTING_KEYS.filter((key) => !PROMINENT.includes(key));

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="space-y-6"
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t(error)}</span>
        </div>
      ) : null}

      <Card variant="elevated" padding="md" className="border-accent/30">
        <p className="ruya-eyebrow mb-4">{t('settings.title')}</p>

        <div className="space-y-5">
          {PROMINENT.map((key) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <label
                  htmlFor={`setting-${key}`}
                  className="cursor-pointer text-small font-medium text-foreground"
                >
                  {humanize(key)}
                </label>
                <p className="mt-0.5 text-small text-muted">{t('settings.maintenanceBody')}</p>
              </div>
              <Switch
                id={`setting-${key}`}
                checked={values[key] === true}
                onCheckedChange={(next) => setValue(key, next)}
              />
            </div>
          ))}
        </div>
      </Card>

      <Card variant="default" padding="md">
        <div className="grid gap-5 sm:grid-cols-2">
          {rest.map((key) => {
            const fallback = SETTING_SHAPE[key];
            const id = `setting-${key}`;

            if (typeof fallback === 'boolean') {
              return (
                <div key={key} className="flex items-center justify-between gap-4 sm:col-span-1">
                  <label htmlFor={id} className="cursor-pointer text-small font-medium text-foreground">
                    {humanize(key)}
                  </label>
                  <Switch
                    id={id}
                    checked={values[key] === true}
                    onCheckedChange={(next) => setValue(key, next)}
                  />
                </div>
              );
            }

            if (typeof fallback === 'number') {
              return (
                <Field key={key} label={humanize(key)} htmlFor={id}>
                  <Input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    value={toNumberValue(values[key])}
                    onChange={(event) => setValue(key, Number(event.target.value))}
                  />
                </Field>
              );
            }

            if (Array.isArray(fallback)) {
              return (
                <Field
                  key={key}
                  label={humanize(key)}
                  htmlFor={id}
                  description={t('settings.language')}
                  className="sm:col-span-2"
                >
                  <Input
                    id={id}
                    value={toStringValue(values[key])}
                    onChange={(event) =>
                      setValue(
                        key,
                        event.target.value
                          .split(',')
                          .map((item) => item.trim())
                          .filter(Boolean),
                      )
                    }
                  />
                </Field>
              );
            }

            return (
              <Field key={key} label={humanize(key)} htmlFor={id} className="sm:col-span-2">
                <Input
                  id={id}
                  value={toStringValue(values[key])}
                  onChange={(event) => setValue(key, event.target.value)}
                />
              </Field>
            );
          })}
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending} loadingLabel={t('common.saving')}>
          <Save className="size-4" aria-hidden="true" />
          {t('common.saveChanges')}
        </Button>
        <p className="text-small text-subtle">{t('settings.maintenanceBody')}</p>
      </div>
    </form>
  );
}
