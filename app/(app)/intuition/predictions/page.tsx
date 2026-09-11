import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarClock, Info, Lock, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { PredictionForm } from '@/features/intuition/prediction-form';
import { PredictionOutcomeMenu } from '@/features/intuition/prediction-outcome-menu';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { getPredictionStats, listPredictions, getPendingResolutions } from '@/services/predictions/service';
import { getSetting } from '@/services/admin/settings';

export const metadata: Metadata = { title: 'Prediction journal' };

const OUTCOME_VARIANT: Record<string, 'default' | 'success' | 'warning' | 'danger' | 'accent'> = {
  ACCURATE: 'success',
  PARTIALLY_ACCURATE: 'accent',
  INACCURATE: 'danger',
  UNCLEAR: 'warning',
  UNRESOLVED: 'default',
};

const OUTCOME_LABEL: Record<string, string> = {
  ACCURATE: 'intuition.outcomeAccurate',
  PARTIALLY_ACCURATE: 'intuition.outcomePartially',
  INACCURATE: 'intuition.outcomeInaccurate',
  UNCLEAR: 'intuition.outcomeUnclear',
  UNRESOLVED: 'intuition.outcomeUnresolved',
};

export default async function PredictionsPage() {
  const user = await requireUser('/intuition/predictions');
  const { t, locale } = await getLocaleContext();

  const moduleEnabled = await getSetting('intuitionModuleEnabled');

  if (!moduleEnabled) {
    return (
      <Container size="narrow" className="py-6 sm:py-9">
        <PageHeader
          eyebrow={t('nav.intuition')}
          title={t('intuition.predictionsTab')}
          description={t('intuition.subtitle')}
        />
        <div className="mt-6">
          <EmptyState icon={Sparkles} title={t('settings.maintenance')} description={t('settings.maintenanceBody')} />
        </div>
      </Container>
    );
  }

  const [predictions, stats, pending] = await Promise.all([
    listPredictions(user.id, { limit: 100 }),
    getPredictionStats(user.id),
    getPendingResolutions(user.id),
  ]);

  return (
    <Container size="default" className="space-y-7 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.intuition')}
        title={t('intuition.predictionsTab')}
        description={t('intuition.subtitle')}
        actions={<PredictionForm />}
      />

      {/* Disclaimer -------------------------------------------------------- */}
      <Card variant="default" padding="md" className="border-accent/25 bg-accent-soft/50">
        <p className="flex items-start gap-2.5 text-small text-accent-strong">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('intuition.disclaimer')}
        </p>
      </Card>

      {/* Objective statistics --------------------------------------------- */}
      <Section title={t('intuition.statsTitle')}>
        <Card variant="elevated" padding="lg">
          <p className="text-body text-foreground">
            {t('intuition.statsLine', { total: stats.total })}
          </p>
          <ul className="mt-3 space-y-1 text-body text-muted">
            <li>{t('intuition.statsAccurate', { count: stats.accurate })}</li>
            <li>{t('intuition.statsPartial', { count: stats.partial })}</li>
            <li>{t('intuition.statsInaccurate', { count: stats.inaccurate })}</li>
            <li>{t('intuition.statsUnresolved', { count: stats.unresolved })}</li>
          </ul>
          <p className="mt-4 border-t border-border pt-3 text-[0.6875rem] text-subtle">
            {t('intuition.statsNote')}
          </p>
        </Card>
      </Section>

      {/* Pending resolutions ----------------------------------------------- */}
      {pending.length > 0 ? (
        <Section title={t('intuition.markOutcome')}>
          <div className="space-y-3">
            {pending.map((prediction) => (
              <Card key={prediction.id} variant="default" padding="md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-small text-foreground">{prediction.statement}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-[0.6875rem] text-subtle">
                      <CalendarClock className="size-3" aria-hidden="true" />
                      {formatDate(prediction.targetDate, locale)}
                    </p>
                  </div>
                  <PredictionOutcomeMenu predictionId={prediction.id} current={prediction.outcome} />
                </div>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {/* All predictions ---------------------------------------------------- */}
      <Section title={t('nav.journal')}>
        {predictions.length > 0 ? (
          <div className="space-y-3">
            {predictions.map((prediction) => {
              const locked = prediction.lockedAt !== null || prediction.targetDate.getTime() <= Date.now();

              return (
                <Card key={prediction.id} variant="default" padding="md">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={OUTCOME_VARIANT[prediction.outcome] ?? 'default'}>
                          {t(OUTCOME_LABEL[prediction.outcome] ?? 'intuition.outcomeUnresolved')}
                        </Badge>
                        <Badge variant="outline">{prediction.category}</Badge>
                        <span className="text-[0.6875rem] text-subtle">
                          {t('intuition.predictionConfidence')}: {prediction.confidence}%
                        </span>
                        {locked ? (
                          <span className="inline-flex items-center gap-1 text-[0.6875rem] text-subtle">
                            <Lock className="size-3" aria-hidden="true" />
                            {formatDate(prediction.targetDate, locale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        ) : (
                          <span className="text-[0.6875rem] text-subtle">
                            {formatDate(prediction.targetDate, locale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>

                      <p className="mt-2.5 whitespace-pre-wrap text-body text-foreground">
                        {prediction.statement}
                      </p>

                      {prediction.notes ? (
                        <p className="mt-2 text-small text-muted">{prediction.notes}</p>
                      ) : null}

                      {locked && prediction.revisions.length > 0 ? (
                        <details className="mt-3">
                          <summary className="cursor-pointer text-[0.6875rem] text-subtle">
                            {t('intuition.predictionLocked')} ({prediction.revisions.length})
                          </summary>
                          <ul className="mt-2 space-y-2 border-s border-border ps-3">
                            {prediction.revisions.map((revision) => (
                              <li key={revision.id} className="text-[0.6875rem] text-subtle">
                                <p className="line-through">{revision.previousStatement}</p>
                                <p className="text-muted">{revision.newStatement}</p>
                                <p>{formatDate(revision.editedAt, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </div>

                    <PredictionOutcomeMenu predictionId={prediction.id} current={prediction.outcome} />
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={CalendarClock}
            title={t('intuition.emptyPredictionsTitle')}
            description={t('intuition.emptyPredictionsBody')}
            action={<PredictionForm />}
          />
        )}
      </Section>

      <div className="flex flex-wrap gap-2 border-t border-border pt-5">
        <Button asChild variant="ghost" size="sm">
          <Link href="/intuition">{t('intuition.journalTab')}</Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/journal">{t('journal.title')}</Link>
        </Button>
      </div>
    </Container>
  );
}
