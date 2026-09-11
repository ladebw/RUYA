import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { SettingsNav, SETTINGS_SECTIONS } from '@/features/settings/settings-nav';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getAppSettings } from '@/services/admin/settings';
import { getUsageOverview } from '@/services/usage/service';
import { getRetrievalStats } from '@/services/rag/retrieval';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser('/settings');
  const { t } = await getLocaleContext();

  const [usage, settings, retrieval] = await Promise.all([
    getUsageOverview(user.id, user.tier, user.role),
    getAppSettings(),
    getRetrievalStats(),
  ]);

  return (
    <Container size="narrow" className="space-y-7 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/profile">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('profile.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('settings.general')}
        title={t('settings.title')}
        description={t('brand.shortPitch')}
      />

      <Section title={t('settings.general')}>
        <Card variant="default" padding="md" className="space-y-3">
          <Row label={t('auth.name')} value={user.name} />
          <Row label={t('auth.email')} value={user.email} />
          <Row
            label={t('theme.label')}
            value={`${t('theme.automatic')} · ${
              user.themePreference.charAt(0) + user.themePreference.slice(1).toLowerCase()
            }`}
          />
          <Row label={t('settings.language')} value={user.locale.toUpperCase()} />
          <Row label={t('profile.timezone')} value={user.timezone} />
        </Card>
      </Section>

      <Section title={t('subscription.usage')}>
        <Card variant="default" padding="md" className="space-y-3">
          <Row
            label={t('interpret.title')}
            value={
              usage.interpretations.unlimited || usage.interpretations.limit === null
                ? t('subscription.unlimited')
                : t('subscription.interpretationsUsed', {
                    used: String(usage.interpretations.count),
                    limit: String(usage.interpretations.limit),
                  })
            }
          />
          <Row label={t('nav.dreams')} value={String(usage.dreams.count)} />
          <Row
            label={t('interpretation.references')}
            value={`${retrieval.readyDocuments}/${retrieval.documentCount} · ${retrieval.chunkCount}`}
          />
        </Card>
      </Section>

      <Section title={t('settings.title')}>
        <SettingsNav sections={SETTINGS_SECTIONS.slice(2)} activeHref="/settings" />
      </Section>

      <Card variant="sunken" padding="md">
        <p className="text-[0.6875rem] leading-relaxed text-subtle">
          {t('settings.maintenance')}: {settings.maintenanceMode ? t('common.yes') : t('common.no')} ·{' '}
          {t('auth.createAccount')}: {settings.registrationEnabled ? t('common.yes') : t('common.no')}
        </p>
      </Card>
    </Container>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-small text-subtle">{label}</span>
      <span className="min-w-0 truncate text-small text-foreground">{value}</span>
    </div>
  );
}
