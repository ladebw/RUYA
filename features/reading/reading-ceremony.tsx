'use client';

import { useEffect, useMemo, useState } from 'react';

import { Logo } from '@/components/brand/logo';
import { useT } from '@/features/i18n/i18n-provider';
import { detectIntent, type ReadingTopic } from '@/services/reading/intent';
import { cn } from '@/lib/utils';

/**
 * The reading ceremony.
 *
 * A full-screen moment while RUYA works. The wordmark holds still, a halo
 * breathes behind it, and faint symbol fragments drift around it — chosen from
 * the topic the reader's words pointed at, so the ceremony already feels like it
 * understood before any result appears.
 *
 * No spinner, no percentage, no model or retrieval vocabulary. Copy rotates on
 * a timer because RUYA genuinely cannot know how long the next step takes, and
 * pretending to measure it would be a lie.
 */

/** Faint marks per topic. Restrained typography, not clip-art. */
const FRAGMENTS: Record<ReadingTopic, string[]> = {
  dream: ['water', 'door', 'night', 'hand'],
  symbolism: ['◇', '○', '△', '◇'],
  astrology: ['☉', '☽', '♃', '♄'],
  numerology: ['3', '7', '9', '1'],
  tarot: ['✦', '✧', '◇', '✦'],
  omens: ['✧', '◇', '✧', '○'],
  synchronicity: ['∞', '◎', '∞', '○'],
  intuition: ['◉', '○', '◉', '◇'],
  fortune: ['✦', '○', '✦', '△'],
  spiritual: ['✧', '○', '✧', '◇'],
  general: ['○', '◇', '○', '✧'],
};

export interface ReadingCeremonyProps {
  /** The reader's words, used to pick the fragments. */
  text: string;
  className?: string;
}

export function ReadingCeremony({ text, className }: ReadingCeremonyProps) {
  const t = useT();

  const topic = useMemo<ReadingTopic>(() => {
    try {
      return detectIntent(text).topic;
    } catch {
      return 'dream';
    }
  }, [text]);

  const steps = [
    t('reading.ceremonyReading'),
    t('reading.ceremonySearching'),
    t('reading.ceremonyConnecting'),
    t('reading.ceremonyPreparing'),
  ];

  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((previous) => (previous < steps.length - 1 ? previous + 1 : previous));
    }, 2100);
    return () => window.clearInterval(timer);
  }, [steps.length]);

  const fragments = FRAGMENTS[topic] ?? FRAGMENTS.dream;

  // Fixed positions around the halo: deterministic so nothing jumps on re-render.
  const placements = [
    { angle: -18, radius: 118, delay: 0 },
    { angle: 62, radius: 138, delay: 900 },
    { angle: 148, radius: 126, delay: 1800 },
    { angle: 232, radius: 142, delay: 2700 },
  ];

  return (
    <div
      className={cn(
        'fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden bg-background',
        className,
      )}
      role="status"
      aria-live="polite"
      aria-label={t('reading.ceremonyReading')}
    >
      {/* Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute size-[26rem] max-w-[92vw] rounded-full opacity-70"
        style={{
          background:
            'radial-gradient(circle, var(--ruya-accent-soft) 0%, transparent 62%)',
          animation: 'ruya-halo-pulse 4.6s ease-in-out infinite',
        }}
      />

      {/* Symbol fragments */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {fragments.slice(0, 4).map((fragment, index) => {
          const placement = placements[index] ?? placements[0]!;
          const radians = (placement.angle * Math.PI) / 180;
          const x = Math.cos(radians) * placement.radius;
          const y = Math.sin(radians) * placement.radius * 0.42;

          return (
            <span
              key={`${fragment}-${index}`}
              className="absolute left-1/2 top-1/2 select-none text-accent"
              style={{
                transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                fontSize: fragment.length > 2 ? '0.8125rem' : '1.375rem',
                letterSpacing: fragment.length > 2 ? '0.18em' : '0',
                animation: `ruya-fragment-float 5.4s ease-in-out ${placement.delay}ms infinite`,
              }}
            >
              {fragment}
            </span>
          );
        })}
      </div>

      {/* Wordmark — held still */}
      <div className="relative flex flex-col items-center">
        <Logo size="xl" />
      </div>

      {/* Rotating copy */}
      <div className="relative mt-12 flex min-h-[3.5rem] flex-col items-center px-8">
        {steps.map((line, index) => (
          <p
            key={line}
            aria-hidden={index !== step}
            className={cn(
              'absolute text-subheading text-muted transition-all duration-700 ease-ruya-soft',
              index === step ? 'opacity-100' : 'translate-y-1 opacity-0',
            )}
          >
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
