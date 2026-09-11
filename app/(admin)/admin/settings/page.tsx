import type { Metadata } from 'next';

import { PageHeader } from '@/components/layout/page-header';
import { SettingsForm } from '@/features/admin/components/settings-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { getAppSettings } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  const { t } = await getLocaleContext();
  const settings = await getAppSettings();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.settings')}
        description={t('settings.general')}
        variant="plain"
      />

      <SettingsForm initial={settings} />
    </div>
  );
}
