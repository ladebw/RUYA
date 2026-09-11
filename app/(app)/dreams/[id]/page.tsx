import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Link2, Moon, Sparkles, Star } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Separator } from '@/components/ui/primitives';
import { Container } from '@/components/layout/page-header';
import { DreamCard } from '@/features/dreams/dream-card';
import { DreamDetailActions } from '@/features/dreams/dream-detail-actions';
import { DreamNotes } from '@/features/dreams/dream-notes';
import { InterpretPanel } from '@/features/interpretation/interpret-panel';
import { InterpretationView } from '@/features/interpretation/interpretation-view';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { getDream } from '@/services/dreams/service';
import { getLatestInterpretation } from '@/services/interpretation/service';
import { checkInterpretationQuota } from '@/services/usage/service';
import { getFeatureFlags } from '@/services/admin/settings';
import { assessDreamSafety, SUPPORT_RESOURCES } from '@/services/safety/detection';
import type { InterpretationStyleValue } from '@/lib/validation/schemas';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser('/dreams');
  const { id } = await params;
  const dream = await getDream(user.id, id);
  return { title: dream?.title ?? 'Dream' };
}

export default async function DreamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser('/dreams');
  const { id } = await params;
  const { t, locale } = await getLocaleContext();

  const dream = await getDream(user.id, id);
  if (!dream) notFound();

  const [interpretation, quota, flags] = await Promise.all([
    getLatestInterpretation(user.id, dream.id),
    checkInterpretationQuota(user.id, user.tier, { role: user.role }),
    getFeatureFlags(),
  ]);

  const shareCardsEnabled = flags.find((flag) => flag.key === 'share_cards')?.enabled ?? true;
  const safety = assessDreamSafety(dream.content);

  const related = [
    ...dream.relationsA.map((relation) => ({
      id: relation.id,
      similarity: relation.similarity,
      rationale: relation.rationale,
      card: relation.dreamB,
    })),
    ...dream.relationsB.map((relation) => ({
      id: relation.id,
      similarity: relation.similarity,
      rationale: relation.rationale,
      card: relation.dreamA,
    })),
  ].sort((a, b) => b.similarity - a.similarity);

  const topSymbol = dream.symbols[0];

  return (
    <Container size="default" className="space-y-6 py-6 sm:py-9">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ms-2 mb-3">
          <Link href="/dreams">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            {t('nav.dreams')}
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="ruya-serif text-title text-foreground">{dream.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-small text-subtle">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {formatDate(dream.dreamDate, locale)}
              </span>
              <span>{t('interpret.wordCount', { count: dream.wordCount })}</span>
              {dream.lucid ? <Badge variant="default">{t('dreams.lucidBadge')}</Badge> : null}
              {dream.nightmare ? <Badge variant="warning">{t('dreams.nightmareBadge')}</Badge> : null}
              {dream.recurring ? <Badge variant="accent">{t('dreams.recurringBadge')}</Badge> : null}
            </div>
          </div>

          <DreamDetailActions
            dreamId={dream.id}
            dreamTitle={dream.title}
            isFavorite={dream.isFavorite}
            shareCardsEnabled={shareCardsEnabled}
            shareContext={{
              topSymbol: topSymbol
                ? { name: topSymbol.canonicalName, description: topSymbol.context ?? '' }
                : null,
              topEmotion: dream.emotions[0]?.label ?? null,
              summary: interpretation?.summary ?? null,
            }}
          />
        </div>
      </div>

      {/* Support banner for content that suggests real distress. */}
      {safety.shouldSurfaceSupport ? (
        <Card variant="default" padding="md" className="border-warning/40 bg-warning-soft">
          <p className="flex items-start gap-2.5 text-small text-warning">
            <Moon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {safety.message}
          </p>
          <ul className="mt-3 space-y-1.5">
            {SUPPORT_RESOURCES.map((resource) => (
              <li key={resource} className="flex gap-2 text-[0.6875rem] text-warning">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                {resource}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* The dream itself -------------------------------------------------- */}
      <Card variant="elevated" padding="lg">
        <p className="ruya-eyebrow mb-3">{t('nav.dreams')}</p>
        <p className="whitespace-pre-wrap text-body leading-relaxed text-foreground">
          {dream.content}
        </p>

        {dream.symbols.length > 0 ? (
          <>
            <Separator className="my-5" />
            <p className="ruya-eyebrow mb-2.5">{t('interpretation.keySymbols')}</p>
            <div className="ruya-rail">
              {dream.symbols.map((symbol) => (
                <Chip
                  key={symbol.id}
                  label={symbol.canonicalName}
                  href={`/symbols/${symbol.slug}`}
                  tone="accent"
                />
              ))}
            </div>
          </>
        ) : null}
      </Card>

      {/* Sleep context ----------------------------------------------------- */}
      {dream.sleepQuality || dream.moodAfterWaking || dream.bedtime || dream.wakeTime ? (
        <Card variant="default" padding="md">
          <p className="ruya-eyebrow mb-3">{t('dreams.sleepContext')}</p>
          <dl className="grid grid-cols-2 gap-3 text-small sm:grid-cols-4">
            {dream.sleepQuality ? (
              <div>
                <dt className="text-subtle">{t('dreams.sleepQuality')}</dt>
                <dd className="text-foreground">{dream.sleepQuality}/5</dd>
              </div>
            ) : null}
            {dream.moodAfterWaking ? (
              <div>
                <dt className="text-subtle">{t('dreams.moodAfterWaking')}</dt>
                <dd className="text-foreground">{dream.moodAfterWaking}</dd>
              </div>
            ) : null}
            {dream.bedtime ? (
              <div>
                <dt className="text-subtle">{t('dreams.bedtime')}</dt>
                <dd className="text-foreground">
                  {formatDate(dream.bedtime, locale, { hour: '2-digit', minute: '2-digit' })}
                </dd>
              </div>
            ) : null}
            {dream.wakeTime ? (
              <div>
                <dt className="text-subtle">{t('dreams.wakeTime')}</dt>
                <dd className="text-foreground">
                  {formatDate(dream.wakeTime, locale, { hour: '2-digit', minute: '2-digit' })}
                </dd>
              </div>
            ) : null}
          </dl>
        </Card>
      ) : null}

      {/* Interpretation ---------------------------------------------------- */}
      {interpretation ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="ruya-serif text-heading text-foreground">{t('interpretation.overall')}</h2>
            <Badge variant="accent">{interpretation.style.toLowerCase()}</Badge>
          </div>

          <InterpretationView
            interpretation={interpretation}
            symbols={dream.symbols}
            emotions={dream.emotions}
            symbolReadings={interpretation.symbolReadings}
          />
        </section>
      ) : (
        <Card variant="quiet" padding="lg" className="text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-accent/30 bg-accent-soft text-accent-strong">
            <Sparkles className="size-4.5" aria-hidden="true" />
          </span>
          <h2 className="ruya-serif mt-3.5 text-heading text-foreground">
            {t('dreams.notInterpreted')}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-muted">{t('interpretation.notCertain')}</p>
        </Card>
      )}

      <InterpretPanel
        dreamId={dream.id}
        defaultStyle={dream.defaultStyle as InterpretationStyleValue}
        hasInterpretation={Boolean(interpretation)}
        quotaExhausted={!quota.allowed}
      />

      {/* Notes ------------------------------------------------------------- */}
      <Card variant="default" padding="md">
        <p className="ruya-eyebrow mb-3">{t('dreams.notes')}</p>
        <DreamNotes dreamId={dream.id} initialNotes={dream.notes} />
      </Card>

      {/* Related dreams ---------------------------------------------------- */}
      {related.length > 0 ? (
        <section className="space-y-3">
          <div>
            <h2 className="ruya-serif text-heading text-foreground">
              {t('interpretation.recurringConnections')}
            </h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-small text-subtle">
              <Link2 className="size-3.5" aria-hidden="true" />
              {t('dreams.relatedHint')}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {related.slice(0, 4).map((relation) => (
              <div key={relation.id} className="space-y-2">
                <p className="text-[0.6875rem] text-subtle">
                  {t('dreams.similarity', {
                    percent: Math.round(relation.similarity * 100),
                  })}
                  {relation.rationale ? ` · ${relation.rationale}` : ''}
                </p>
                <DreamCard dream={relation.card} locale={locale} variant="compact" />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Journal entries for this dream ------------------------------------ */}
      {dream.journalEntries.length > 0 ? (
        <Card variant="default" padding="md">
          <p className="ruya-eyebrow mb-3">{t('journal.title')}</p>
          <ul className="space-y-3">
            {dream.journalEntries.map((entry) => (
              <li key={entry.id}>
                <p className="text-small font-medium text-foreground">{entry.title}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-small text-muted">{entry.content}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <p className="flex items-center gap-2 pt-2 text-[0.6875rem] text-subtle">
        <Star className="size-3" aria-hidden="true" />
        {t('interpretation.notCertain')}
      </p>
    </Container>
  );
}
