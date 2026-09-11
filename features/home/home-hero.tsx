'use client';

import Link from 'next/link';
import { BookMarked, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';
import { useTheme } from '@/features/theme/theme-provider';

/**
 * Time-aware greeting.
 *
 * The hour comes from the device clock — the same source that drives the
 * atmosphere — but the greeting stays restrained: RUYA never narrates the
 * clock beyond this one line.
 */
export function HomeHero({ name }: { name: string }) {
  const t = useT();
  const { currentHour, theme } = useTheme();

  const greetingKey =
    currentHour >= 5 && currentHour < 12
      ? 'greeting.morning'
      : currentHour >= 12 && currentHour < 17
        ? 'greeting.afternoon'
        : currentHour >= 17 && currentHour < 22
          ? 'greeting.evening'
          : 'greeting.lateNight';

  const subtitleKey =
    theme === 'night'
      ? 'greeting.homeSubtitleNight'
      : theme === 'dawn'
        ? 'greeting.homeSubtitleMorning'
        : theme === 'dusk'
          ? 'greeting.homeSubtitleEvening'
          : 'greeting.homeSubtitle';

  return (
    <section className="animate-ruya-rise">
      <h1 className="ruya-serif text-title text-foreground" suppressHydrationWarning>
        {t(greetingKey)}, {name}
      </h1>
      <p className="mt-2 max-w-xl text-subheading text-muted" suppressHydrationWarning>
        {t(subtitleKey)}
      </p>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/interpret">
            <Sparkles className="size-4" aria-hidden="true" />
            {t('home.heroCta')}
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/journal">
            <BookMarked className="size-4" aria-hidden="true" />
            {t('home.heroSecondaryCta')}
          </Link>
        </Button>
      </div>
    </section>
  );
}
