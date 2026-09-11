import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { DreamPreferencesForm } from '@/features/settings/settings-forms';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Dream preferences' };

export default async function DreamSettingsPage() {
  const user = await requireUser('/settings/dreams');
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
        title={t('settings.dreamPreferences')}
        description={t('interpret.styleHint')}
      />

      <Card variant="default" padding="lg">
        <DreamPreferencesForm initialStyle={user.defaultInterpretationStyle} />
      </Card>

      <Section title={t('settings.interpretationPreferences')}>
        <Card variant="sunken" padding="md">
          <p className="text-small text-muted">{t('onboarding.preferenceNote')}</p>
        </Card>
      </Section>
    </Container>
  );
}
