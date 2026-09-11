import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import {
  DeleteAccountCard,
  ExportDataCard,
  PrivacyAssuranceCard,
} from '@/features/settings/data-controls';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Data' };

export default async function DataSettingsPage() {
  await requireUser('/settings/data');
  const { t } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-7 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/settings">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('settings.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('settings.title')}
        title={t('profile.data')}
        description={t('settings.exportHint')}
      />

      <Section title={t('settings.export')}>
        <ExportDataCard />
      </Section>

      <PrivacyAssuranceCard />

      <Section title={t('settings.dangerZone')}>
        <DeleteAccountCard />
      </Section>
    </Container>
  );
}
