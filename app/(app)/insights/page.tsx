import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Compass, LineChart, MapPin, Moon, Sparkles, Users } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress, Separator } from '@/components/ui/primitives';
import { Container, PageHeader, Section } from '@/components/layout/page-header';
import { DreamCalendar } from '@/features/insights/dream-calendar';
import { categoryDisplayName } from '@/features/symbols/categories';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber, toPercent } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { getDreamStats } from '@/services/dreams/service';
import {
  getCategoryBreakdown,
  getCategoryEmotionCorrelations,
  getDreamCalendar,
  getDreamFrequency,
  getEmotionalPatterns,
  getRecurringEntities,
  getRecurringSymbols,
  getStoredInsights,
  getThemeTrends,
} from '@/services/insights/service';
import type { SymbolCategory } from '@prisma/client';

export const metadata: Metadata = { title: 'Insights' };

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const user = await requireUser('/insights');
  const { t, locale } = await getLocaleContext();
  const params = await searchParams;

  const month = parseMonth(params.m);

  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);

  const [
    stats,
    symbols,
    emotions,
    themes,
    people,
    places,
    calendar,
    frequency,
    categories,
    correlations,
    insights,
  ] = await Promise.all([
    getDreamStats(user.id),
    getRecurringSymbols(user.id, 90, 10),
    getEmotionalPatterns(user.id, 90, 8),
    getThemeTrends(user.id, 180, 8),
    getRecurringEntities(user.id, 'people', 180, 6),
    getRecurringEntities(user.id, 'places', 180, 6),
    getDreamCalendar(user.id, monthStart, monthEnd),
    getDreamFrequency(user.id, 90),
    getCategoryBreakdown(user.id, 180),
    getCategoryEmotionCorrelations(user.id, 180, 3, 3),
    getStoredInsights(user.id),
  ]);

  const hasData = stats.total >= 3;
  const maxFrequency = frequency.reduce((max, bucket) => Math.max(max, bucket.count), 1);
  const totalCategoryCount = categories.reduce((sum, entry) => sum + entry.count, 0);

  if (!hasData) {
    return (
      <Container size="default" className="py-6 sm:py-9">
        <PageHeader
          eyebrow={t('nav.insights')}
          title={t('insights.title')}
          description={t('insights.subtitle')}
        />
        <div className="mt-6">
          <EmptyState
            icon={LineChart}
            title={t('insights.emptyTitle')}
            description={t('insights.emptyBody')}
            action={
              <Button asChild>
                <Link href="/interpret">
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t('home.heroCta')}
                </Link>
              </Button>
            }
          />
        </div>
      </Container>
    );
  }

  return (
    <Container size="default" className="space-y-9 py-6 sm:py-9">
      <PageHeader
        eyebrow={t('nav.insights')}
        title={t('insights.title')}
        description={t('insights.subtitle')}
      />

      {/* Generated insights ------------------------------------------------- */}
      {insights.length > 0 ? (
        <Section title={t('home.latestInsight')}>
          <div className="grid gap-3 sm:grid-cols-2">
            {insights.slice(0, 4).map((insight) => (
              <Card key={insight.id} variant="elevated" padding="md">
                <Badge variant={insight.isUserDataCorrelation ? 'accent' : 'default'}>
                  {insight.isUserDataCorrelation
                    ? t('insights.userDataLabel')
                    : t('insights.referenceLabel')}
                </Badge>
                <h3 className="mt-2.5 text-subheading font-medium text-foreground">
                  {insight.title}
                </h3>
                <p className="mt-1.5 text-small leading-relaxed text-muted">{insight.body}</p>
                {insight.isUserDataCorrelation ? (
                  <p className="mt-2.5 text-[0.6875rem] text-subtle">
                    {t('insights.correlationNote')}
                  </p>
                ) : null}
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {/* Recurring symbols -------------------------------------------------- */}
      <Section title={t('insights.recurringSymbols')} description={t('insights.windowLast90')}>
        {symbols.length > 0 ? (
          <Card variant="default" padding="md">
            <ul className="space-y-3.5">
              {symbols.map((symbol) => {
                const share = symbols[0]?.count ? symbol.count / symbols[0].count : 0;
                return (
                  <li key={symbol.slug}>
                    <div className="flex items-baseline justify-between gap-3">
                      <Link
                        href={`/symbols/${symbol.slug}`}
                        className="text-small font-medium text-foreground underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent"
                      >
                        {symbol.canonicalName}
                      </Link>
                      <span className="text-small tabular-nums text-subtle">{symbol.count}</span>
                    </div>
                    <Progress value={Math.round(share * 100)} className="mt-2" />
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[0.6875rem] text-subtle">{t('insights.correlationNote')}</p>
          </Card>
        ) : (
          <EmptyState
            icon={Compass}
            title={t('home.emptySymbolsTitle')}
            description={t('home.emptySymbolsBody')}
            size="sm"
          />
        )}
      </Section>

      {/* Emotional patterns ------------------------------------------------- */}
      <Section title={t('insights.emotionalPatterns')}>
        {emotions.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {emotions.map((emotion) => (
              <Card key={emotion.label} variant="default" padding="md">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-small font-medium capitalize text-foreground">
                    {emotion.label}
                  </span>
                  <span className="text-small tabular-nums text-subtle">{emotion.count}</span>
                </div>
                <p className="mt-1.5 text-[0.6875rem] text-subtle">
                  {t('interpretation.confidence')}: {emotion.averageIntensity.toFixed(2)}
                </p>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Moon}
            title={t('home.emptyEmotionsTitle')}
            description={t('home.emptyEmotionsBody')}
            size="sm"
          />
        )}
      </Section>

      {/* Category ↔ emotion correlations ----------------------------------- */}
      {correlations.length > 0 ? (
        <Section title={t('insights.dreamCategories')}>
          <div className="space-y-3">
            {correlations.map((correlation) => (
              <Card
                key={`${correlation.category}-${correlation.emotion}`}
                variant="default"
                padding="md"
              >
                <p className="text-body text-foreground">
                  {t('insights.categoryEmotion', {
                    category: categoryDisplayName(correlation.category, locale),
                    emotion: correlation.emotion,
                  })}
                </p>
                <p className="mt-2 text-[0.6875rem] text-subtle">{t('insights.correlationNote')}</p>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {/* Themes over time --------------------------------------------------- */}
      <Section title={t('insights.themesOverTime')}>
        {themes.length > 0 ? (
          <Card variant="default" padding="md">
            <ul className="space-y-3">
              {themes.map((theme) => (
                <li key={theme.label} className="flex items-center justify-between gap-3">
                  <span className="text-small text-foreground">{theme.label}</span>
                  <span className="flex items-center gap-3 text-[0.6875rem] text-subtle">
                    <span>{formatNumber(theme.count, locale)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {theme.firstSeen.toISOString().slice(0, 10)} →{' '}
                      {theme.lastSeen.toISOString().slice(0, 10)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState
            icon={LineChart}
            title={t('insights.emptyTitle')}
            description={t('insights.emptyBody')}
            size="sm"
          />
        )}
      </Section>

      {/* People and places -------------------------------------------------- */}
      <div className="grid gap-6 sm:grid-cols-2">
        <Section title={t('insights.frequentPeople')}>
          {people.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {people.map((entry) => (
                <Chip key={entry.label} label={entry.label} count={entry.count} tone="muted" />
              ))}
            </div>
          ) : (
            <EmptyState icon={Users} title={t('insights.emptyTitle')} size="sm" variant="plain" />
          )}
        </Section>

        <Section title={t('insights.frequentPlaces')}>
          {places.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {places.map((entry) => (
                <Chip key={entry.label} label={entry.label} count={entry.count} tone="muted" />
              ))}
            </div>
          ) : (
            <EmptyState icon={MapPin} title={t('insights.emptyTitle')} size="sm" variant="plain" />
          )}
        </Section>
      </div>

      {/* Calendar ----------------------------------------------------------- */}
      <Section title={t('insights.dreamCalendar')}>
        <DreamCalendar month={month} days={calendar} locale={locale} />
      </Section>

      {/* Frequency ---------------------------------------------------------- */}
      <Section title={t('insights.dreamFrequency')} description={t('insights.windowLast90')}>
        {frequency.length > 0 ? (
          <Card variant="default" padding="md">
            <div className="flex h-28 items-end gap-1" role="img" aria-label={t('insights.dreamFrequency')}>
              {frequency.map((bucket) => (
                <div
                  key={bucket.dayKey}
                  className="flex-1 rounded-t-sm bg-accent/70"
                  style={{ height: `${Math.max(6, (bucket.count / maxFrequency) * 100)}%` }}
                  title={`${bucket.dayKey}: ${bucket.count}`}
                />
              ))}
            </div>
            <Separator className="my-4" />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-small text-muted">
              <span>
                <CalendarDays className="me-1.5 inline size-3.5" aria-hidden="true" />
                {frequency.length} {t('dreams.filterAll').toLowerCase()}
              </span>
              <span>{t('home.dreamStreak')}: {stats.currentStreak}</span>
              <span>
                {t('dreams.sortLongest')}: {formatNumber(stats.averageWordCount, locale)}
              </span>
            </div>
          </Card>
        ) : (
          <EmptyState icon={CalendarDays} title={t('insights.emptyTitle')} size="sm" />
        )}
      </Section>

      {/* Categories --------------------------------------------------------- */}
      {categories.length > 0 ? (
        <Section title={t('insights.dreamCategories')}>
          <Card variant="default" padding="md">
            <ul className="space-y-3">
              {categories.map((entry) => (
                <li key={entry.category}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-small text-foreground">
                      {categoryDisplayName(entry.category as SymbolCategory, locale)}
                    </span>
                    <span className="text-small tabular-nums text-subtle">
                      {toPercent(entry.count, totalCategoryCount)}%
                    </span>
                  </div>
                  <Progress
                    value={toPercent(entry.count, totalCategoryCount)}
                    className="mt-2"
                  />
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      ) : null}
    </Container>
  );
}

function parseMonth(value: string | undefined): Date {
  if (value) {
    const match = value.match(/^(\d{4})-(\d{2})$/u);
    if (match?.[1] && match[2]) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      if (month >= 0 && month <= 11) return new Date(year, month, 1);
    }
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}
