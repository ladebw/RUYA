import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { LanguagePicker } from '@/features/settings/language-picker';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Language' };

export default async function LanguageSettingsPage() {
  await requireUser('/settings/language');
  const { t } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-6 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/settings">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('settings.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('settings.title')}
        title={t('settings.language')}
        description={t('onboarding.languageBody')}
      />

      <Card variant="default" padding="lg">
        <LanguagePicker />
      </Card>
    </Container>
  );
}
