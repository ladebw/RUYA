import type { Metadata } from 'next';

import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { Logo } from '@/components/brand/logo';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'About RUYA' };

export default async function AboutPage() {
  const { t } = await getLocaleContext();

  const principles = [
    {
      title: t('landing.featurePrivacyTitle'),
      body: t('landing.featurePrivacyBody'),
    },
    {
      title: t('interpretation.notCertain'),
      body: t('onboarding.preferenceNote'),
    },
    {
      title: t('landing.featureTraditionsTitle'),
      body: t('landing.featureTraditionsBody'),
    },
    {
      title: t('intuition.title'),
      body: t('intuition.disclaimer'),
    },
  ];

  return (
    <Container size="narrow" className="space-y-8 py-12 sm:py-16">
      <div className="text-center">
        <Logo size="lg" accentDot />
      </div>

      <PageHeader
        eyebrow={t('brand.name')}
        title={t('legal.aboutTitle')}
        description={t('legal.aboutBody')}
        variant="editorial"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {principles.map((principle) => (
          <Card key={principle.title} variant="default" padding="lg">
            <h2 className="ruya-serif text-subheading text-foreground">{principle.title}</h2>
            <p className="mt-2 text-small leading-relaxed text-muted">{principle.body}</p>
          </Card>
        ))}
      </div>

      <Card variant="sunken" padding="lg">
        <p className="text-small leading-relaxed text-muted">{t('landing.disclaimer')}</p>
      </Card>
    </Container>
  );
}
