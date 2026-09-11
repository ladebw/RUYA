import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { AuditedContentLookup } from '@/features/admin/components/audited-content-dialog';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Reports' };

export default async function AdminReportsPage() {
  const { t } = await getLocaleContext();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.reports')}
        description={t('admin.moderationWarning')}
        variant="plain"
      />

      <Section title={t('admin.reports')}>
        <EmptyState
          icon={ShieldAlert}
          title={t('notifications.emptyTitle')}
          description={t('admin.restrictedBody')}
          size="lg"
        />
      </Section>

      <Section title={t('admin.aggregateOnly')} description={t('admin.moderationWarning')}>
        <Card variant="default" padding="md" className="space-y-4">
          <p className="text-body text-muted">{t('admin.aggregateOnly')}</p>
          <p className="text-small text-muted">{t('admin.moderationWarning')}</p>
          <AuditedContentLookup />
        </Card>
      </Section>

      <Section title={t('settings.privacy')}>
        <Card variant="sunken" padding="md">
          <p className="text-small text-muted">{t('legal.privacyBody')}</p>
        </Card>
      </Section>
    </div>
  );
}
