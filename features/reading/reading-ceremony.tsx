'use client';

import { useEffect, useState } from 'react';

import { Logo } from '@/components/brand/logo';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

/**
 * The reading ceremony.
 *
 * A centred composition while RUYA works: a halo that breathes, thin gold
 * orbits turning slowly around it, and a few small accents riding those orbits.
 * Everything is CSS and inline SVG, so it costs no image bytes, stays sharp at
 * any pixel density, and stops entirely under `prefers-reduced-motion`.
 *
 * The steps advance on a timer rather than tracking real progress. RUYA
 * genuinely cannot know how long the next step takes, and a fake percentage
 * would be a lie; a calm sequence that simply shows where it has reached is
 * honest about being a wait.
 *
 * No spinner, no percentage, and no vocabulary about how any of it works.
 */

export interface ReadingCeremonyProps {
  className?: string;
}

/** A small, restrained set of accents. Not words, and not scattered at random. */
const ACCENTS = ['✦', '◇', '·', '✧'] as const;

export function ReadingCeremony({ className }: ReadingCeremonyProps) {
  const t = useT();

  const steps = [
    t('reading.ceremonyReading'),
    t('reading.ceremonyExploring'),
    t('reading.ceremonyConnecting'),
    t('reading.ceremonyPreparing'),
  ];

  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((previous) => (previous < steps.length - 1 ? previous + 1 : previous));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [steps.length]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden bg-background px-8',
        className,
      )}
      role="status"
      aria-live="polite"
      aria-label={t('reading.ceremonyReading')}
    >
      <div className="flex w-full max-w-xs flex-col items-center">
        {/* Halo, orbits and accents */}
        <svg
          viewBox="0 0 320 320"
          className="size-[min(72vw,17rem)]"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <radialGradient id="ruya-ceremony-glow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="var(--ruya-accent)" stopOpacity="0.16" />
              <stop offset="58%" stopColor="var(--ruya-accent)" stopOpacity="0.04" />
              <stop offset="100%" stopColor="var(--ruya-accent)" stopOpacity="0" />
            </radialGradient>
            {/*
              The crescent is a circle with a second circle cut out of it.
              Drawing it as two arcs needs both radii to span the same chord,
              and when the inner radius is too small SVG silently rescales it
              into a shape with no area — which is why the mark was invisible.
              A mask has no such ambiguity.
            */}
            <mask id="ruya-ceremony-crescent">
              <circle cx="160" cy="160" r="38" fill="#ffffff" />
              <circle cx="179" cy="150" r="33" fill="#000000" />
            </mask>
          </defs>

          {/* Breathing halo. Kept low so the crescent stays legible on top. */}
          <circle cx="160" cy="160" r="152" fill="url(#ruya-ceremony-glow)" className="ruya-ceremony-halo" />

          {/* Outer orbit, carrying one small mark */}
          <g className="ruya-orbit-slow">
            <circle
              cx="160"
              cy="160"
              r="132"
              fill="none"
              stroke="var(--ruya-accent)"
              strokeOpacity="0.42"
              strokeWidth="0.9"
            />
            <circle cx="160" cy="28" r="2.8" fill="var(--ruya-accent-strong)" fillOpacity="0.9" />
          </g>

          {/* Inner ellipse, tilted, carrying another */}
          <g className="ruya-orbit-slower">
            <ellipse
              cx="160"
              cy="160"
              rx="112"
              ry="60"
              fill="none"
              stroke="var(--ruya-accent)"
              strokeOpacity="0.3"
              strokeWidth="0.9"
            />
            <circle cx="272" cy="160" r="2" fill="var(--ruya-accent-strong)" fillOpacity="0.8" />
          </g>

          {/* Still ring, close to the mark */}
          <circle
            cx="160"
            cy="160"
            r="86"
            fill="none"
            stroke="var(--ruya-accent)"
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />

          {/* Fixed accents, placed rather than scattered */}
          <text
            x="160"
            y="46"
            textAnchor="middle"
            fontSize="11"
            fill="var(--ruya-accent-strong)"
            fillOpacity="0.7"
            className="ruya-twinkle"
          >
            {ACCENTS[0]}
          </text>
          <text
            x="292"
            y="196"
            textAnchor="middle"
            fontSize="9"
            fill="var(--ruya-accent-strong)"
            fillOpacity="0.6"
            className="ruya-twinkle"
            style={{ animationDelay: '1.2s' }}
          >
            {ACCENTS[1]}
          </text>
          <text
            x="30"
            y="196"
            textAnchor="middle"
            fontSize="9"
            fill="var(--ruya-accent-strong)"
            fillOpacity="0.6"
            className="ruya-twinkle"
            style={{ animationDelay: '2.1s' }}
          >
            {ACCENTS[2]}
          </text>
          <text
            x="160"
            y="296"
            textAnchor="middle"
            fontSize="10"
            fill="var(--ruya-accent-strong)"
            fillOpacity="0.65"
            className="ruya-twinkle"
            style={{ animationDelay: '0.6s' }}
          >
            {ACCENTS[3]}
          </text>

          {/* The crescent */}
          <circle
            cx="160"
            cy="160"
            r="38"
            fill="var(--ruya-accent-strong)"
            mask="url(#ruya-ceremony-crescent)"
          />
        </svg>

        {/* Wordmark */}
        <div className="mt-9">
          <Logo size="lg" />
        </div>

        <div className="mt-4 h-px w-10 bg-accent/40" aria-hidden="true" />

        {/* Steps. The reached ones are marked; the current one leads. */}
        <ol className="mt-7 w-full space-y-3.5">
          {steps.map((line, index) => {
            const done = index < step;
            const active = index === step;
            return (
              <li key={line} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-4 shrink-0 place-items-center rounded-full border transition-colors duration-700 ease-ruya-soft',
                    done && 'border-accent-strong bg-accent-strong',
                    active && 'border-accent-strong bg-accent-soft',
                    !done && !active && 'border-border-strong',
                  )}
                >
                  {done ? (
                    <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
                      <path
                        d="M2.5 6.2 4.8 8.5 9.5 3.8"
                        fill="none"
                        stroke="var(--ruya-primary-text)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : active ? (
                    <span className="size-1.5 rounded-full bg-accent-strong" />
                  ) : null}
                </span>

                <span
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'text-small transition-colors duration-700 ease-ruya-soft',
                    active && 'text-foreground',
                    done && 'text-muted',
                    !done && !active && 'text-subtle',
                  )}
                >
                  {line}
                </span>
              </li>
            );
          })}
        </ol>

        <p className="mt-10 text-[0.6875rem] tracking-[0.08em] text-subtle">
          {t('reading.ceremonyTagline')}
        </p>
      </div>
    </div>
  );
}
