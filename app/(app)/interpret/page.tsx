import type { Metadata } from 'next';

import { Container } from '@/components/layout/page-header';
import { DreamComposer } from '@/features/dreams/dream-composer';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';
import { getFeatureFlags } from '@/services/admin/settings';
import type { InterpretationStyleValue } from '@/lib/validation/schemas';

export const metadata: Metadata = { title: 'Interpret a dream' };

export default async function InterpretPage() {
  const user = await requireUser('/interpret');
  const { t, locale } = await getLocaleContext();

  const flags = await getFeatureFlags();
  const voiceEnabled = flags.find((flag) => flag.key === 'voice_input')?.enabled ?? true;

  const prompts = [
    { label: t('interpret.promptWhere'), hint: t('interpret.promptWhere') },
    { label: t('interpret.promptWho'), hint: t('interpret.promptWho') },
    { label: t('interpret.promptFeel'), hint: t('interpret.promptFeel') },
    { label: t('interpret.promptBeforeWaking'), hint: t('interpret.promptBeforeWaking') },
    { label: t('interpret.promptDetails'), hint: t('interpret.promptDetails') },
  ];

  return (
    <Container size="narrow" className="py-6 sm:py-9">
      <header className="mb-7">
        <p className="ruya-eyebrow">{t('interpret.eyebrow')}</p>
        <h1 className="ruya-serif mt-2 text-title text-foreground">{t('interpret.title')}</h1>
      </header>

      <DreamComposer
        defaultStyle={user.defaultInterpretationStyle as InterpretationStyleValue}
        locale={locale}
        prompts={prompts}
        voiceEnabled={voiceEnabled}
      />
    </Container>
  );
}
