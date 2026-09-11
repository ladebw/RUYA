import Link from 'next/link';

import { Progress } from '@/components/ui/primitives';
import { getTranslator } from '@/lib/i18n/translator';
import { cn } from '@/lib/utils';

export interface UsageMeterProps {
  used: number;
  limit: number | null;
  unlimited: boolean;
  className?: string;
}

/**
 * Monthly interpretation usage, shown in the desktop sidebar and on the
 * subscription pages. Renders nothing when there is no limit to show.
 */
export async function UsageMeter({ used, limit, unlimited, className }: UsageMeterProps) {
  const t = await getTranslator();

  if (unlimited || limit === null) {
    return (
      <p className={cn('px-3 text-small text-subtle', className)}>
        {t('subscription.unlimited')}
      </p>
    );
  }

  const percent = limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const nearLimit = percent >= 80;

  return (
    <div className={cn('rounded-ruya border border-border bg-surface p-3', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="ruya-eyebrow">{t('subscription.usage')}</p>
        <p className="text-small tabular-nums text-muted">
          {used}/{limit}
        </p>
      </div>

      <Progress value={percent} className="mt-2" indicatorClassName={nearLimit ? 'bg-warning' : undefined} />

      <p className="mt-2 text-[0.6875rem] leading-snug text-subtle">
        {t('subscription.interpretationsUsed', { used: String(used), limit: String(limit) })}
      </p>

      {nearLimit ? (
        <Link
          href="/profile/subscription"
          className="mt-2 inline-block text-[0.6875rem] font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('subscription.upgradeHint')}
        </Link>
      ) : null}
    </div>
  );
}
