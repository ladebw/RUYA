import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { ClearMemoryCard, PrivacyAssuranceCard } from '@/features/settings/data-controls';
import { PrivacySettingsForm } from '@/features/settings/settings-forms';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Privacy' };

export default async function PrivacySettingsPage() {
  const user = await requireUser('/settings/privacy');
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
        title={t('settings.privacy')}
        description={t('legal.privacyBody')}
      />

      <Section title={t('settings.aiPersonalization')}>
        <PrivacySettingsForm
          initial={{
            aiPersonalizationEnabled: user.aiPersonalizationEnabled,
            aiMemoryEnabled: user.aiMemoryEnabled,
            analyticsOptOut: user.analyticsOptOut,
            shareCardsEnabled: user.shareCardsEnabled,
          }}
        />
      </Section>

      <ClearMemoryCard />

      <PrivacyAssuranceCard />

      <Card variant="default" padding="md">
        <p className="ruya-eyebrow mb-2">{t('onboarding.privacyTitle')}</p>
        <ul className="space-y-1.5 text-small text-muted">
          <li>{t('onboarding.privacyPoint5')}</li>
          <li>{t('onboarding.privacyPoint6')}</li>
          <li>{t('onboarding.privacyPoint1')}</li>
        </ul>
      </Card>
    </Container>
  );
}
