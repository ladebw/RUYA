import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Shield, User } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { UserAvatar } from '@/components/ui/primitives';
import { Container, PageHeader } from '@/components/layout/page-header';
import { SignOutButton } from '@/features/auth/components/sign-out-button';
import { PROFILE_SECTIONS, SettingsNav } from '@/features/settings/settings-nav';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';
import { getDreamStats } from '@/services/dreams/service';
import { getUsageOverview } from '@/services/usage/service';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const user = await requireUser('/profile');
  const { t, locale } = await getLocaleContext();

  const [stats, usage] = await Promise.all([
    getDreamStats(user.id),
    getUsageOverview(user.id, user.tier, user.role),
  ]);

  return (
    <Container size="narrow" className="space-y-7 py-6 sm:py-9">
      <PageHeader eyebrow={t('profile.title')} title={user.name} />

      {/* Identity ---------------------------------------------------------- */}
      <Card variant="elevated" padding="lg">
        <div className="flex items-center gap-4">
          <UserAvatar name={user.name} src={user.image} className="size-14" />

          <div className="min-w-0 flex-1">
            <p className="truncate text-subheading font-medium text-foreground">{user.name}</p>
            <p className="truncate text-small text-muted">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant={user.tier === 'PLUS' ? 'accent' : 'default'}>
                {user.tier === 'PLUS' ? t('subscription.plus') : t('subscription.free')}
              </Badge>
              {user.role === 'ADMIN' ? (
                <Badge variant="solid">
                  <Shield className="me-1 size-3" aria-hidden="true" />
                  {t('admin.title')}
                </Badge>
              ) : null}
              {!user.emailVerified ? <Badge variant="warning">{t('auth.verifyEmailTitle')}</Badge> : null}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4">
          <div>
            <p className="ruya-eyebrow">{t('nav.dreams')}</p>
            <p className="mt-1 text-subheading tabular-nums text-foreground">{stats.total}</p>
          </div>
          <div>
            <p className="ruya-eyebrow">{t('dreams.filterInterpreted')}</p>
            <p className="mt-1 text-subheading tabular-nums text-foreground">{stats.interpreted}</p>
          </div>
          <div>
            <p className="ruya-eyebrow">{t('home.dreamStreak')}</p>
            <p className="mt-1 text-subheading tabular-nums text-foreground">{stats.currentStreak}</p>
          </div>
        </div>

        <p className="mt-4 text-[0.6875rem] text-subtle">
          {t('profile.memberSince', {
            date: formatDate(user.createdAt, locale, { month: 'long', year: 'numeric' }),
          })}
        </p>

        {!user.emailVerified ? (
          <p className="mt-3 rounded-ruya border border-warning/35 bg-warning-soft p-3 text-[0.6875rem] text-warning">
            {t('auth.verifyEmailBody')}
          </p>
        ) : null}
      </Card>

      {/* Usage ------------------------------------------------------------- */}
      <Card variant="default" padding="md">
        <p className="ruya-eyebrow mb-2">{t('subscription.usage')}</p>
        <p className="text-body text-foreground">
          {usage.interpretations.unlimited || usage.interpretations.limit === null
            ? t('subscription.unlimited')
            : t('subscription.interpretationsUsed', {
                used: String(usage.interpretations.count),
                limit: String(usage.interpretations.limit),
              })}
        </p>
        <Link
          href="/profile/subscription"
          className="mt-2 inline-flex items-center gap-1 text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          {t('subscription.title')}
          <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </Card>

      {/* Sections ---------------------------------------------------------- */}
      <SettingsNav sections={PROFILE_SECTIONS} />

      <div className="flex flex-wrap gap-2 border-t border-border pt-5">
        <Link
          href="/profile/edit"
          className="inline-flex items-center gap-1.5 text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4"
        >
          <User className="size-3.5" aria-hidden="true" />
          {t('profile.editProfile')}
        </Link>
        <SignOutButton />
      </div>
    </Container>
  );
}
