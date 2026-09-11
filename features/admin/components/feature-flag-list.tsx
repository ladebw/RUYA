'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { adminToggleFeatureFlagAction } from '@/features/admin/actions';
import { useT } from '@/features/i18n/i18n-provider';

export interface FeatureFlagRow {
  key: string;
  enabled: boolean;
  description: string;
}

/** Feature-flag list. Each switch writes immediately and reports the result. */
export function FeatureFlagList({ flags }: { flags: FeatureFlagRow[] }) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [local, setLocal] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(flags.map((flag) => [flag.key, flag.enabled])),
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function toggle(key: string, next: boolean) {
    setLocal((current) => ({ ...current, [key]: next }));
    setBusyKey(key);

    const result = await adminToggleFeatureFlagAction(key, next);
    setBusyKey(null);

    if (!result.ok) {
      setLocal((current) => ({ ...current, [key]: !next }));
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    toast({ title: t('admin.saved'), variant: 'success' });
    router.refresh();
  }

  return (
    <ul className="divide-y divide-border">
      {flags.map((flag) => {
        const enabled = local[flag.key] ?? flag.enabled;
        const switchId = `flag-${flag.key}`;

        return (
          <li key={flag.key} className="flex items-start justify-between gap-4 px-4 py-4">
            <div className="min-w-0">
              <label htmlFor={switchId} className="cursor-pointer text-small font-medium text-foreground">
                {flag.key}
              </label>
              <p className="mt-0.5 text-small text-muted">{flag.description}</p>
            </div>

            <Switch
              id={switchId}
              checked={enabled}
              disabled={busyKey === flag.key}
              onCheckedChange={(next) => toggle(flag.key, next)}
            />
          </li>
        );
      })}
    </ul>
  );
}
