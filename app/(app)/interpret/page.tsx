import type { Metadata } from 'next';

import { Container } from '@/components/layout/page-header';
import { findExample } from '@/features/reading/examples';
import { ReadingComposer } from '@/features/reading/reading-composer';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Interpret' };

/**
 * The universal input.
 *
 * One field, one action. Whatever is written here — a dream, a number, a card,
 * a sign, a question — RUYA works out what kind of reading it is on its own.
 * There is no title, no style selector and no category selector.
 *
 * `?topic=` only softens the placeholder when someone arrives from a Home
 * example; it does not select a mode, and the intent detector still decides.
 */
export default async function InterpretPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  await requireUser('/interpret');
  const { t, locale } = await getLocaleContext();
  const { topic } = await searchParams;

  const example = findExample(topic);

  return (
    <Container size="narrow" className="py-10 sm:py-16">
      <ReadingComposer
        locale={locale}
        placeholder={example ? t(example.placeholderKey) : undefined}
        eyebrow={example ? t(example.titleKey) : null}
      />
    </Container>
  );
}