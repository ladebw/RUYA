import type { Metadata } from 'next';

import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { SUPPORT_RESOURCES } from '@/services/safety/detection';
import { getLocaleContext } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Help' };

export default async function HelpPage() {
  const { t } = await getLocaleContext();

  const questions = [
    { title: t('interpret.prompt'), body: t('interpret.promptDetails') },
    { title: t('interpretation.symbolBySymbol'), body: t('interpretation.symbolBySymbol') },
    { title: t('interpretation.noReferences'), body: t('interpretation.grounded', { count: 4 }) },
    { title: t('settings.dreamReminder'), body: t('settings.dreamReminderHint') },
    { title: t('settings.clearMemory'), body: t('settings.clearMemoryHint') },
    { title: t('settings.deleteAccountTitle'), body: t('settings.deleteAccountBody') },
    { title: t('nav.symbols'), body: t('symbols.emptyBody') },
    { title: t('nav.insights'), body: t('insights.emptyBody') },
  ];

  return (
    <Container size="narrow" className="space-y-7 py-12 sm:py-16">
      <PageHeader
        eyebrow={t('brand.name')}
        title={t('legal.helpTitle')}
        description={t('legal.helpBody')}
      />

      <div className="space-y-3">
        {questions.map((question) => (
          <Card key={question.title} variant="default" padding="lg">
            <h2 className="ruya-serif text-subheading text-foreground">{question.title}</h2>
            <p className="mt-2 text-small leading-relaxed text-muted">{question.body}</p>
          </Card>
        ))}
      </div>

      <Card variant="sunken" padding="lg">
        <h2 className="ruya-serif text-subheading text-foreground">{t('errors.serverTitle')}</h2>
        <ul className="mt-3 space-y-2">
          {SUPPORT_RESOURCES.map((resource) => (
            <li key={resource} className="flex gap-2 text-small text-muted">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              {resource}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[0.6875rem] leading-relaxed text-subtle">
          {t('landing.disclaimer')}
        </p>
      </Card>
    </Container>
  );
}
