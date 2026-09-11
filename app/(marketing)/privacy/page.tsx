import type { Metadata } from 'next';

import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Privacy' };

export default async function PrivacyPage() {
  const { t } = await getLocaleContext();

  const sections = [
    { title: t('onboarding.privacyTitle'), body: t('legal.privacyBody') },
    {
      title: t('onboarding.privacyPoint5'),
      body: t('settings.aiMemoryHint'),
    },
    {
      title: t('settings.exportData'),
      body: t('settings.exportHint'),
    },
    {
      title: t('settings.deleteAccountTitle'),
      body: t('settings.deleteAccountBody'),
    },
    {
      title: t('settings.clearMemory'),
      body: t('settings.clearMemoryHint'),
    },
    {
      title: t('admin.aggregateOnly'),
      body: t('insights.correlationNote'),
    },
    {
      title: t('interpretation.notCertain'),
      body: t('landing.disclaimer'),
    },
  ];

  return (
    <Container size="narrow" className="space-y-7 py-12 sm:py-16">
      <PageHeader
        eyebrow={t('brand.name')}
        title={t('legal.privacyTitle')}
        description={t('legal.privacyBody')}
      />

      <div className="space-y-3">
        {sections.map((section) => (
          <Card key={section.title} variant="default" padding="lg">
            <h2 className="ruya-serif text-subheading text-foreground">{section.title}</h2>
            <p className="mt-2 text-small leading-relaxed text-muted">{section.body}</p>
          </Card>
        ))}
      </div>
    </Container>
  );
}
