import type { Metadata } from 'next';
import { Flag, Megaphone } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { FeatureFlagList } from '@/features/admin/components/feature-flag-list';
import { getLocaleContext } from '@/lib/i18n/server';
import { getAppSettings, getFeatureFlags } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'Content' };

export default async function AdminContentPage() {
  const { t } = await getLocaleContext();
  const [flags, settings] = await Promise.all([getFeatureFlags(), getAppSettings()]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.content')}
        description={t('settings.general')}
        variant="plain"
      />

      <Section title={t('admin.content')} description={t('common.more')}>
        {flags.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <FeatureFlagList flags={flags} />
          </Card>
        ) : (
          <EmptyState
            icon={Flag}
            title={t('notifications.emptyTitle')}
            description={t('common.more')}
          />
        )}
      </Section>

      <Section title={t('settings.maintenance')} description={t('settings.maintenanceBody')}>
        <Card variant="default" padding="md" className="space-y-4">
          <div className="flex items-start gap-3">
            <Megaphone className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-small text-muted">{t('settings.maintenanceBody')}</p>
          </div>

          {settings.systemNotice.trim().length > 0 ? (
            <p className="rounded-ruya border border-border bg-surface-sunken p-4 text-body text-foreground">
              {settings.systemNotice}
            </p>
          ) : (
            <p className="text-small text-subtle">{t('common.none')}</p>
          )}
        </Card>
      </Section>
    </div>
  );
}
