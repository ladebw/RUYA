import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { ThemePreferencePicker } from '@/features/theme/theme-preference-picker';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Appearance' };

export default async function AppearancePage() {
  await requireUser('/profile/appearance');
  const { t } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-6 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/profile">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('profile.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('profile.title')}
        title={t('theme.sectionTitle')}
        description={t('theme.sectionDescription')}
      />

      <Card variant="default" padding="lg">
        <ThemePreferencePicker />
      </Card>

      <Card variant="sunken" padding="md">
        <p className="text-[0.6875rem] leading-relaxed text-subtle">
          {t('theme.automaticDescription')} {t('settings.maintenanceBody')}
        </p>
      </Card>
    </Container>
  );
}
