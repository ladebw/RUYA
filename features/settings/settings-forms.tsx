'use client';

import { Check } from 'lucide-react';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { EMPTY_FORM_STATE } from '@/features/auth/form-state';
import { useT } from '@/features/i18n/i18n-provider';
import {
  updateDreamPreferencesAction,
  updateNotificationPreferencesAction,
  updatePrivacySettingsAction,
  updateProfileAction,
} from '@/features/settings/actions';
import { ORDERED_LOCALES, type Locale } from '@/lib/i18n/config';
import type { ThemePreference } from '@/lib/theme';

const STYLES = ['BALANCED', 'TRADITIONAL', 'PSYCHOLOGICAL', 'JUNGIAN', 'SYMBOLIC'] as const;

function StatusMessage({ ok }: { ok: boolean }) {
  const t = useT();
  if (!ok) return null;
  return (
    <p className="flex items-center gap-1.5 text-small text-success">
      <Check className="size-3.5" aria-hidden="true" />
      {t('profile.savedValues')}
    </p>
  );
}

export interface ProfileFormProps {
  initial: {
    name: string;
    image: string | null;
    locale: Locale;
    timezone: string;
    themePreference: ThemePreference;
    defaultInterpretationStyle: string;
  };
  timezones: string[];
}

export function ProfileForm({ initial, timezones }: ProfileFormProps) {
  const t = useT();
  const [state, formAction, pending] = useActionState(updateProfileAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('auth.name')}
          error={state.fieldErrors?.name ? t(state.fieldErrors.name) : undefined}
        >
          <Input name="name" defaultValue={initial.name} required minLength={2} maxLength={80} />
        </Field>

        <Field
          label={t('profile.changeAvatar')}
          description={t('profile.avatarHint')}
          error={state.fieldErrors?.image ? t(state.fieldErrors.image) : undefined}
        >
          <Input
            name="image"
            type="url"
            defaultValue={initial.image ?? ''}
            placeholder="https://"
            inputMode="url"
          />
        </Field>

        <Field label={t('settings.language')}>
          <Select name="locale" defaultValue={initial.locale}>
            {ORDERED_LOCALES.map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.label} ({entry.englishLabel})
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('profile.timezone')} description={t('profile.timezoneHint')}>
          <Select name="timezone" defaultValue={initial.timezone}>
            {timezones.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('theme.label')} description={t('theme.sectionDescription')}>
          <Select
            name="themePreference"
            defaultValue={initial.themePreference.toUpperCase()}
          >
            <option value="AUTOMATIC">{t('theme.automatic')}</option>
            <option value="DAWN">{t('theme.dawn')}</option>
            <option value="DAY">{t('theme.day')}</option>
            <option value="DUSK">{t('theme.dusk')}</option>
            <option value="NIGHT">{t('theme.night')}</option>
          </Select>
        </Field>

        <Field label={t('profile.defaultStyle')} description={t('interpret.styleHint')}>
          <Select name="defaultInterpretationStyle" defaultValue={initial.defaultInterpretationStyle}>
            {STYLES.map((style) => (
              <option key={style} value={style}>
                {style.charAt(0) + style.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {state.error && !state.fieldErrors ? (
        <p role="alert" className="text-small text-danger-strong">
          {t(state.error)}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          {t('common.saveChanges')}
        </Button>
        <StatusMessage ok={state.ok} />
      </div>
    </form>
  );
}

export function PrivacySettingsForm({
  initial,
}: {
  initial: {
    aiPersonalizationEnabled: boolean;
    aiMemoryEnabled: boolean;
    analyticsOptOut: boolean;
    shareCardsEnabled: boolean;
  };
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    async (_prev: typeof EMPTY_FORM_STATE, formData: FormData) =>
      updatePrivacySettingsAction(formData),
    EMPTY_FORM_STATE,
  );

  const rows = [
    {
      name: 'aiPersonalizationEnabled',
      label: t('settings.aiPersonalization'),
      hint: t('settings.aiMemoryHint'),
      checked: initial.aiPersonalizationEnabled,
    },
    {
      name: 'aiMemoryEnabled',
      label: t('settings.aiMemory'),
      hint: t('settings.clearMemoryHint'),
      checked: initial.aiMemoryEnabled,
    },
    {
      name: 'shareCardsEnabled',
      label: t('common.share'),
      hint: t('symbols.yourDreamsPrivate'),
      checked: initial.shareCardsEnabled,
    },
    {
      name: 'analyticsOptOut',
      label: t('settings.privacy'),
      hint: t('admin.aggregateOnly'),
      checked: initial.analyticsOptOut,
    },
  ];

  return (
    <form action={formAction} className="space-y-4">
      <ul className="space-y-3">
        {rows.map((row) => (
          <li
            key={row.name}
            className="flex items-start justify-between gap-4 rounded-ruya border border-border bg-surface p-3.5"
          >
            <span className="min-w-0">
              <span className="block text-small font-medium text-foreground">{row.label}</span>
              <span className="mt-0.5 block text-[0.6875rem] leading-relaxed text-subtle">
                {row.hint}
              </span>
            </span>
            <Switch name={row.name} defaultChecked={row.checked} aria-label={row.label} />
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          {t('common.saveChanges')}
        </Button>
        <StatusMessage ok={state.ok} />
      </div>
    </form>
  );
}

export interface NotificationSettingsFormProps {
  initial: {
    dreamReminderEnabled: boolean;
    dreamReminderTime: string;
    weeklyInsightEnabled: boolean;
    recurringPatternEnabled: boolean;
    newReferenceEnabled: boolean;
    subscriptionEnabled: boolean;
    channelEmail: boolean;
    channelPush: boolean;
  };
  remindersAvailable: boolean;
  pushSupported: boolean;
}

export function NotificationSettingsForm({
  initial,
  remindersAvailable,
  pushSupported,
}: NotificationSettingsFormProps) {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    async (_prev: typeof EMPTY_FORM_STATE, formData: FormData) =>
      updateNotificationPreferencesAction(formData),
    EMPTY_FORM_STATE,
  );

  return (
    <form action={formAction} className="space-y-6">
      <Card variant="default" padding="md">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-small font-medium text-foreground">{t('settings.dreamReminder')}</p>
            <p className="mt-0.5 text-[0.6875rem] text-subtle">{t('settings.dreamReminderHint')}</p>
          </div>
          <Switch
            name="dreamReminderEnabled"
            defaultChecked={initial.dreamReminderEnabled && remindersAvailable}
            disabled={!remindersAvailable}
            aria-label={t('settings.dreamReminder')}
          />
        </div>

        <Field label={t('settings.reminderTime')} className="mt-4">
          <Input
            type="time"
            name="dreamReminderTime"
            defaultValue={initial.dreamReminderTime}
            className="w-40"
          />
        </Field>
      </Card>

      <Card variant="default" padding="md">
        <p className="ruya-eyebrow mb-3">{t('nav.notifications')}</p>
        <ul className="space-y-3">
          {[
            {
              name: 'weeklyInsightEnabled',
              label: t('settings.weeklyInsight'),
              hint: t('settings.weeklyInsightHint'),
              checked: initial.weeklyInsightEnabled,
            },
            {
              name: 'recurringPatternEnabled',
              label: t('settings.recurringPattern'),
              hint: t('settings.recurringPatternHint'),
              checked: initial.recurringPatternEnabled,
            },
            {
              name: 'newReferenceEnabled',
              label: t('settings.newReference'),
              hint: t('interpretation.references'),
              checked: initial.newReferenceEnabled,
            },
            {
              name: 'subscriptionEnabled',
              label: t('settings.subscriptionNotices'),
              hint: t('subscription.title'),
              checked: initial.subscriptionEnabled,
            },
          ].map((row) => (
            <li key={row.name} className="flex items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block text-small text-foreground">{row.label}</span>
                <span className="mt-0.5 block text-[0.6875rem] text-subtle">{row.hint}</span>
              </span>
              <Switch name={row.name} defaultChecked={row.checked} aria-label={row.label} />
            </li>
          ))}
        </ul>
      </Card>

      <Card variant="default" padding="md">
        <p className="ruya-eyebrow mb-3">{t('notifications.title')}</p>
        <ul className="space-y-3">
          <li className="flex items-center justify-between gap-4">
            <span className="text-small text-foreground">{t('settings.channelInApp')}</span>
            <Switch name="channelInApp" defaultChecked disabled aria-label={t('settings.channelInApp')} />
          </li>
          <li className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-small text-foreground">{t('settings.channelEmail')}</span>
              <span className="mt-0.5 block text-[0.6875rem] text-subtle">
                {t('common.optional')}
              </span>
            </span>
            <Switch name="channelEmail" defaultChecked={initial.channelEmail} aria-label={t('settings.channelEmail')} />
          </li>
          <li className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-small text-foreground">{t('settings.channelPush')}</span>
              <span className="mt-0.5 block text-[0.6875rem] text-subtle">
                {pushSupported ? t('settings.channelPushHint') : t('settings.pushUnsupported')}
              </span>
            </span>
            <Switch
              name="channelPush"
              defaultChecked={initial.channelPush && pushSupported}
              disabled={!pushSupported}
              aria-label={t('settings.channelPush')}
            />
          </li>
        </ul>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          {t('common.saveChanges')}
        </Button>
        <StatusMessage ok={state.ok} />
      </div>
    </form>
  );
}

export function DreamPreferencesForm({ initialStyle }: { initialStyle: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    async (_prev: typeof EMPTY_FORM_STATE, formData: FormData) =>
      updateDreamPreferencesAction(formData),
    EMPTY_FORM_STATE,
  );

  return (
    <form action={formAction} className="space-y-5">
      <Field label={t('profile.defaultStyle')} description={t('interpret.styleHint')}>
        <Select name="defaultInterpretationStyle" defaultValue={initialStyle}>
          {STYLES.map((style) => (
            <option key={style} value={style}>
              {style.charAt(0) + style.slice(1).toLowerCase()}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          {t('common.saveChanges')}
        </Button>
        <StatusMessage ok={state.ok} />
      </div>
    </form>
  );
}

export { Checkbox };
