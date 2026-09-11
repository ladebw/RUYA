import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/primitives';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getAppSettings } from '@/services/admin/settings';
import { getUsageOverview } from '@/services/usage/service';

export const metadata: Metadata = { title: 'Subscription' };

export default async function SubscriptionPage() {
  const user = await requireUser('/profile/subscription');
  const { t } = await getLocaleContext();

  const [usage, settings] = await Promise.all([
    getUsageOverview(user.id, user.tier, user.role),
    getAppSettings(),
  ]);

  const freeFeatures = [
    t('subscription.freeFeature1'),
    t('subscription.freeFeature1Value', { limit: String(settings.freeMonthlyInterpretations) }),
    t('subscription.freeFeature2'),
    t('symbols.title'),
  ];

  const plusFeatures = [
    t('subscription.plusFeature1'),
    t('subscription.plusFeature1Value', { limit: String(settings.plusMonthlyInterpretations) }),
    t('subscription.plusFeature2'),
    t('subscription.plusFeature3'),
    t('subscription.plusFeature4'),
    t('subscription.plusFeature5'),
  ];

  const used = usage.interpretations.count;
  const limit = usage.interpretations.limit;
  const percent = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <Container size="narrow" className="space-y-7 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/profile">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('profile.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('subscription.title')}
        title={user.tier === 'PLUS' ? t('subscription.plus') : t('subscription.free')}
        description={t('subscription.currentPlan')}
      />

      {/* Usage ------------------------------------------------------------- */}
      <Card variant="elevated" padding="lg">
        <div className="flex items-baseline justify-between gap-3">
          <p className="ruya-eyebrow">{t('subscription.usage')}</p>
          <p className="text-small tabular-nums text-muted">
            {usage.interpretations.unlimited || limit === null
              ? t('subscription.unlimited')
              : `${used}/${limit}`}
          </p>
        </div>

        {!usage.interpretations.unlimited && limit !== null ? (
          <Progress value={percent} className="mt-3" indicatorClassName={percent >= 80 ? 'bg-warning' : undefined} />
        ) : null}

        {!usage.interpretations.unlimited && limit !== null ? (
          <p className="mt-3 text-small text-muted">
            {t('subscription.interpretationsUsed', { used: String(used), limit: String(limit) })}
          </p>
        ) : null}

        {!usage.interpretations.unlimited && limit !== null && used >= limit ? (
          <p className="mt-3 rounded-ruya border border-warning/35 bg-warning-soft p-3 text-small text-warning">
            {t('subscription.limitReachedBody')}
          </p>
        ) : null}
      </Card>

      {/* Plans -------------------------------------------------------------- */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card
          variant={user.tier === 'FREE' ? 'elevated' : 'default'}
          padding="lg"
          className={user.tier === 'FREE' ? 'border-accent/40' : undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="ruya-serif text-heading text-foreground">{t('subscription.free')}</h2>
            {user.tier === 'FREE' ? <Badge variant="accent">{t('subscription.currentPlan')}</Badge> : null}
          </div>

          <ul className="mt-4 space-y-2">
            {freeFeatures.map((feature) => (
              <li key={feature} className="flex gap-2 text-small text-muted">
                <Check className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </Card>

        <Card
          variant={user.tier === 'PLUS' ? 'elevated' : 'default'}
          padding="lg"
          className={user.tier === 'PLUS' ? 'border-accent/40' : undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="ruya-serif text-heading text-foreground">{t('subscription.plus')}</h2>
            {user.tier === 'PLUS' ? <Badge variant="accent">{t('subscription.currentPlan')}</Badge> : null}
          </div>

          <ul className="mt-4 space-y-2">
            {plusFeatures.map((feature) => (
              <li key={feature} className="flex gap-2 text-small text-muted">
                <Check className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>

          {user.tier === 'FREE' ? (
            <Button type="button" className="mt-5" block disabled>
              {t('subscription.upgrade')}
            </Button>
          ) : null}
        </Card>
      </div>

      <Card variant="sunken" padding="md">
        <p className="text-small text-muted">{t('subscription.notConfigured')}</p>
      </Card>

      <Section title={t('profile.data')}>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href="/settings/data">{t('settings.exportData')}</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/settings">{t('settings.title')}</Link>
          </Button>
        </div>
      </Section>
    </Container>
  );
}
