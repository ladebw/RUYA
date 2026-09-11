import type { Metadata } from 'next';

import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Terms' };

export default async function TermsPage() {
  const { t } = await getLocaleContext();

  const sections = [
    { title: t('legal.termsTitle'), body: t('legal.termsBody') },
    {
      title: t('interpretation.notCertain'),
      body: t('landing.disclaimer'),
    },
    {
      title: t('intuition.title'),
      body: t('intuition.disclaimer'),
    },
    {
      title: t('intuition.statsTitle'),
      body: t('intuition.statsNote'),
    },
  ];

  return (
    <Container size="narrow" className="space-y-7 py-12 sm:py-16">
      <PageHeader
        eyebrow={t('brand.name')}
        title={t('legal.termsTitle')}
        description={t('legal.termsBody')}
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
