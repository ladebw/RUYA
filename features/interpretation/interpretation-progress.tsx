'use client';

import { useEffect, useState } from 'react';

import { Card } from '@/components/ui/card';
import { useT } from '@/features/i18n/i18n-provider';

/**
 * Progressive interpretation state.
 *
 * The copy advances on a timer rather than reporting fake percentages — RUYA
 * genuinely does each of these steps, but it cannot know how long any of them
 * will take, so it never claims a number.
 */
export function InterpretationProgress() {
  const t = useT();

  const steps = [
    t('progress.reading'),
    t('progress.symbols'),
    t('progress.references'),
    t('progress.patterns'),
    t('progress.preparing'),
  ];

  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((previous) => (previous < steps.length - 1 ? previous + 1 : previous));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [steps.length]);

  return (
    <div className="flex flex-col items-center py-10 text-center" role="status" aria-live="polite">
      <span className="relative flex size-14 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full border border-accent/25" />
        <span
          className="absolute inset-2 animate-pulse rounded-full border border-accent/40"
          style={{ animationDuration: '2.4s' }}
        />
        <span className="size-2.5 rounded-full bg-accent" />
      </span>

      <p className="ruya-shimmer-text mt-6 text-subheading font-medium">{steps[index]}</p>
      <p className="mt-2 text-small text-subtle">{t('progress.note')}</p>

      <ol className="mt-7 w-full max-w-xs space-y-2 text-start">
        {steps.map((step, position) => (
          <li
            key={step}
            className={
              position <= index
                ? 'flex items-center gap-2.5 text-small text-muted transition-colors duration-500'
                : 'flex items-center gap-2.5 text-small text-subtle/60 transition-colors duration-500'
            }
          >
            <span
              className={
                position < index
                  ? 'size-1.5 rounded-full bg-accent'
                  : position === index
                    ? 'size-1.5 animate-pulse rounded-full bg-accent'
                    : 'size-1.5 rounded-full bg-border-strong'
              }
              aria-hidden="true"
            />
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

export { Card as ProgressCard };
