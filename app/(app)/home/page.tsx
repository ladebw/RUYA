import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, Compass, Flame, LineChart, Moon, Sparkles, Star } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Container, Section } from '@/components/layout/page-header';
import { DreamCard } from '@/features/dreams/dream-card';
import { HomeHero } from '@/features/home/home-hero';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { listDreams, getDreamStats } from '@/services/dreams/service';
import {
  getEmotionalPatterns,
  getRecurringSymbols,
  getStoredInsights,
} from '@/services/insights/service';

export const metadata: Metadata = { title: 'Home' };

export default async function HomePage() {
  const user = await requireUser('/home');
  const { t, locale } = await getLocaleContext();

  const [recent, stats, recurringSymbols, emotions, insights] = await Promise.all([
    listDreams(user.id, { pageSize: 4 }),
    getDreamStats(user.id),
    getRecurringSymbols(user.id, 90, 8),
    getEmotionalPatterns(user.id, 90, 5),
    getStoredInsights(user.id),
  ]);

  const latestInsight = insights[0];
  const hasEnoughData = stats.total >= 3;

  return (
    <Container size="default" className="space-y-9 py-6 sm:py-9">
      <HomeHero name={user.name.split(' ')[0] ?? user.name} />

      {/* Streak + quick numbers ------------------------------------------ */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          icon={Flame}
          label={t('home.dreamStreak')}
          value={
            stats.currentStreak > 0
              ? t('home.streakDays', { count: stats.currentStreak })
              : t('home.streakNone')
          }
          hint={stats.currentStreak > 0 ? undefined : t('home.streakHint')}
        />
        <StatTile icon={BookMarked} label={t('home.recentDreams')} value={formatNumber(stats.total, locale)} />
        <StatTile
          icon={Star}
          label={t('dreams.filterFavorites')}
          value={formatNumber(stats.favorites, locale)}
        />
        <StatTile
          icon={LineChart}
          label={t('dreams.filterInterpreted')}
          value={formatNumber(stats.interpreted, locale)}
        />
      </section>

      {/* Latest insight --------------------------------------------------- */}
      <Section title={t('home.latestInsight')}>
        {latestInsight ? (
          <Card variant="elevated" padding="lg">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={latestInsight.isUserDataCorrelation ? 'accent' : 'default'}>
                    {latestInsight.isUserDataCorrelation
                      ? t('insights.userDataLabel')
                      : t('insights.referenceLabel')}
                  </Badge>
                </div>
                <h3 className="ruya-serif mt-2.5 text-heading text-foreground">
                  {latestInsight.title}
                </h3>
                <p className="mt-2 text-body text-muted">{latestInsight.body}</p>

                {latestInsight.isUserDataCorrelation ? (
                  <p className="mt-3 text-[0.6875rem] text-subtle">{t('insights.correlationNote')}</p>
                ) : null}
              </div>
              <Moon className="hidden size-5 shrink-0 text-accent sm:block" aria-hidden="true" />
            </div>

            <Button asChild variant="secondary" size="sm" className="mt-4">
              <Link href="/insights">{t('common.viewAll')}</Link>
            </Button>
          </Card>
        ) : (
          <EmptyState
            icon={LineChart}
            title={hasEnoughData ? t('home.emptyInsightTitle') : t('insights.emptyTitle')}
            description={hasEnoughData ? t('home.emptyInsightBody') : t('insights.emptyBody')}
            size="sm"
          />
        )}
      </Section>

      {/* Recent dreams ---------------------------------------------------- */}
      <Section
        title={t('home.recentDreams')}
        action={
          recent.total > 0 ? (
            <Link
              href="/dreams"
              className="text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
            >
              {t('common.viewAll')}
            </Link>
          ) : null
        }
      >
        {recent.dreams.length > 0 ? (
          <div className="ruya-stagger grid gap-3">
            {recent.dreams.map((dream) => (
              <DreamCard key={dream.id} dream={dream} locale={locale} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookMarked}
            title={t('home.emptyDreamsTitle')}
            description={t('home.emptyDreamsBody')}
            action={
              <Button asChild>
                <Link href="/interpret">
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t('home.heroCta')}
                </Link>
              </Button>
            }
          />
        )}
      </Section>

      {/* Recurring symbols ------------------------------------------------ */}
      <Section
        title={t('home.recurringSymbols')}
        description={hasEnoughData ? t('insights.windowLast90') : undefined}
      >
        {recurringSymbols.length > 0 ? (
          <div className="ruya-rail">
            {recurringSymbols.map((symbol) => (
              <Chip
                key={symbol.slug}
                label={symbol.canonicalName}
                href={`/symbols/${symbol.slug}`}
                tone="accent"
                count={symbol.count}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title={t('home.emptySymbolsTitle')}
            description={t('home.emptySymbolsBody')}
            size="sm"
          />
        )}
      </Section>

      {/* Emotions --------------------------------------------------------- */}
      <Section title={t('home.frequentEmotions')}>
        {emotions.length > 0 ? (
          <div className="ruya-rail">
            {emotions.map((emotion) => (
              <Chip
                key={emotion.label}
                label={emotion.label}
                href={`/dreams?emotion=${encodeURIComponent(emotion.label)}`}
                tone="default"
                count={emotion.count}
              />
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

      {/* Recently discovered meanings ------------------------------------ */}
      <Section title={t('home.recentMeanings')}>
        {recurringSymbols.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {recurringSymbols.slice(0, 4).map((symbol) => (
              <Card key={symbol.slug} variant="interactive" padding="md">
                <Link href={`/symbols/${symbol.slug}`} className="block">
                  <h3 className="text-subheading font-medium text-foreground">
                    {symbol.canonicalName}
                  </h3>
                  <p className="mt-1 text-small text-muted">
                    {t('symbols.appearances', { count: symbol.count })}
                  </p>
                </Link>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title={t('symbols.emptyTitle')}
            description={t('symbols.emptyBody')}
            size="sm"
            action={
              <Button asChild variant="secondary">
                <Link href="/symbols">{t('nav.symbols')}</Link>
              </Button>
            }
          />
        )}
      </Section>
    </Container>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card variant="default" padding="sm" className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-subtle">
        <Icon className="size-3.5" aria-hidden="true" />
        <span className="ruya-eyebrow">{label}</span>
      </span>
      <span className="text-body font-medium text-foreground">{value}</span>
      {hint ? <span className="text-[0.6875rem] leading-snug text-subtle">{hint}</span> : null}
    </Card>
  );
}
