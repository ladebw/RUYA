import Link from 'next/link';
import { BookOpen, Compass, HelpCircle, Link2, Quote, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Separator } from '@/components/ui/primitives';
import { getTranslator } from '@/lib/i18n/translator';
import { humanizeTradition } from '@/services/symbols/meanings';
import { cn } from '@/lib/utils';
import type { InterpretationRecord } from '@/services/interpretation/service';
import type { DreamSymbol, DreamEmotion } from '@prisma/client';

export interface InterpretationViewProps {
  interpretation: InterpretationRecord;
  symbols: DreamSymbol[];
  emotions: DreamEmotion[];
  /** The model's per-symbol readings, stored on the interpretation payload. */
  symbolReadings: Array<{
    name: string;
    context: string;
    meaning: string;
    traditions: string[];
    sources: number[];
  }>;
  className?: string;
}

function SectionCard({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: typeof BookOpen;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card variant="default" padding="lg" className={className}>
      <div className="flex items-center gap-2.5">
        <Icon className="size-4 text-accent-strong" aria-hidden="true" />
        <h2 className="text-subheading font-medium text-foreground">{title}</h2>
      </div>
      <div className="mt-3.5 space-y-3 text-body leading-relaxed text-foreground">{children}</div>
    </Card>
  );
}

/**
 * The structured interpretation.
 *
 * Deliberately not one long paragraph: summary, symbols, perspectives,
 * questions and references are separate, scannable blocks, and every
 * interpretive claim is hedged.
 */
export async function InterpretationView({
  interpretation,
  symbols,
  emotions,
  symbolReadings,
  className,
}: InterpretationViewProps) {
  const t = await getTranslator();

  const perspectives: Array<{ key: string; label: string; body: string | null }> = [
    { key: 'psychological', label: t('interpretation.psychological'), body: interpretation.psychological },
    { key: 'jungian', label: t('interpretation.jungian'), body: interpretation.jungian },
    { key: 'traditional', label: t('interpretation.traditional'), body: interpretation.traditional },
    { key: 'symbolic', label: t('interpretation.symbolic'), body: interpretation.symbolic },
  ].filter((entry) => Boolean(entry.body && entry.body.trim().length > 0));

  const readingByName = new Map(symbolReadings.map((reading) => [reading.name.toLowerCase(), reading]));

  return (
    <div className={cn('space-y-5', className)}>
      {/* Summary -------------------------------------------------------- */}
      <Card variant="elevated" padding="lg">
        <p className="ruya-eyebrow">{t('interpretation.summary')}</p>
        <p className="mt-3 text-body leading-relaxed text-foreground">{interpretation.summary}</p>

        {interpretation.themes.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {interpretation.themes.map((theme) => (
              <Badge key={theme} variant="default" size="md">
                {theme}
              </Badge>
            ))}
          </div>
        ) : null}
      </Card>

      {/* Key symbols ---------------------------------------------------- */}
      {symbols.length > 0 ? (
        <section>
          <p className="ruya-eyebrow mb-2.5">{t('interpretation.keySymbols')}</p>
          <div className="ruya-rail">
            {symbols.map((symbol) => (
              <Chip
                key={symbol.id}
                label={symbol.canonicalName}
                href={`/symbols/${symbol.slug}`}
                tone="accent"
                count={symbol.occurrences > 1 ? symbol.occurrences : undefined}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Emotions ------------------------------------------------------- */}
      {emotions.length > 0 ? (
        <section>
          <p className="ruya-eyebrow mb-2.5">{t('interpretation.emotionsDetected')}</p>
          <div className="ruya-rail">
            {emotions.map((emotion) => (
              <Chip key={emotion.id} label={emotion.label} tone="muted" />
            ))}
          </div>
        </section>
      ) : null}

      {/* Overall -------------------------------------------------------- */}
      <SectionCard icon={Sparkles} title={t('interpretation.overall')}>
        {interpretation.overall.split('\n\n').map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </SectionCard>

      {/* Symbol by symbol ---------------------------------------------- */}
      {symbols.length > 0 ? (
        <section className="space-y-3">
          <h2 className="ruya-serif text-heading text-foreground">
            {t('interpretation.symbolBySymbol')}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {symbols.slice(0, 8).map((symbol) => {
              const reading = readingByName.get(symbol.canonicalName.toLowerCase());
              return (
                <Card key={symbol.id} variant="default" padding="md" className="flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/symbols/${symbol.slug}`}
                      className="text-subheading font-medium text-foreground underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent"
                    >
                      {symbol.canonicalName}
                    </Link>
                    <Badge variant="outline">{symbol.category.toLowerCase()}</Badge>
                  </div>

                  {reading?.context || symbol.context ? (
                    <p className="mt-2.5 text-small italic text-muted">
                      {reading?.context || symbol.context}
                    </p>
                  ) : null}

                  {reading?.meaning ? (
                    <p className="mt-2.5 text-small leading-relaxed text-foreground">
                      {reading.meaning}
                    </p>
                  ) : null}

                  {reading?.traditions && reading.traditions.length > 0 ? (
                    <>
                      <Separator className="my-3" />
                      <p className="ruya-eyebrow mb-1.5">{t('interpretation.traditions')}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {reading.traditions.map((tradition) => (
                          <Badge key={tradition} variant="default">
                            {humanizeTradition(tradition as never) === 'General' ? tradition : tradition}
                          </Badge>
                        ))}
                      </div>
                    </>
                  ) : null}

                  {reading?.sources && reading.sources.length > 0 ? (
                    <div className="mt-3 flex items-center gap-1.5 text-[0.6875rem] text-subtle">
                      <BookOpen className="size-3" aria-hidden="true" />
                      {t('interpretation.sources')}: {reading.sources.join(', ')}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Perspective sections ------------------------------------------ */}
      {perspectives.map((perspective) => (
        <SectionCard key={perspective.key} icon={Quote} title={perspective.label}>
          {(perspective.body ?? '').split('\n\n').map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </SectionCard>
      ))}

      {/* Reflection questions ------------------------------------------ */}
      {interpretation.reflectionQuestions.length > 0 ? (
        <SectionCard icon={HelpCircle} title={t('interpretation.reflectionQuestions')}>
          <ul className="space-y-2.5">
            {interpretation.reflectionQuestions.map((question, index) => (
              <li key={index} className="flex gap-2.5 text-body text-foreground">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                {question}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {/* References ----------------------------------------------------- */}
      {interpretation.citations.length > 0 ? (
        <SectionCard icon={BookOpen} title={t('interpretation.references')}>
          <ul className="space-y-3">
            {interpretation.citations.map((citation) => (
              <li key={citation.id} className="text-small">
                <p className="font-medium text-foreground">{citation.title}</p>
                <p className="text-muted">
                  {citation.author} · {humanizeTradition(citation.tradition)}
                </p>
                {citation.excerpt ? (
                  <p className="mt-1 italic text-subtle">“{citation.excerpt}”</p>
                ) : null}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : (
        <Card variant="quiet" padding="md">
          <p className="flex items-start gap-2 text-small text-muted">
            <Compass className="mt-0.5 size-3.5 shrink-0 text-subtle" aria-hidden="true" />
            {t('interpretation.noReferences')}
          </p>
        </Card>
      )}

      {/* Confidence + disclaimers -------------------------------------- */}
      <Card variant="sunken" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="ruya-eyebrow">{t('interpretation.confidence')}</p>
          <p className="text-small tabular-nums text-muted">
            {Math.round(interpretation.confidence * 100)}%
          </p>
        </div>

        {interpretation.citations.length > 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-[0.6875rem] text-subtle">
            <Link2 className="size-3" aria-hidden="true" />
            {t('interpretation.grounded', { count: interpretation.citations.length })}
          </p>
        ) : null}

        <div className="mt-3 space-y-1.5">
          {interpretation.disclaimers.map((disclaimer, index) => (
            <p key={index} className="text-[0.6875rem] leading-relaxed text-subtle">
              {disclaimer}
            </p>
          ))}
        </div>

        {interpretation.model ? (
          <p className="mt-3 text-[0.6875rem] text-subtle">
            {t('interpretation.generatedBy', { model: interpretation.model })}
          </p>
        ) : null}
      </Card>
    </div>
  );
}
