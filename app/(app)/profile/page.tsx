import type { Metadata } from 'next';
import Link from 'next/link';
import { History } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/layout/page-header';
import { SignOutButton } from '@/features/auth/components/sign-out-button';
import { AccountForm } from '@/features/profile/account-form';
import { ProfileRow } from '@/features/profile/profile-row';
import { LanguagePicker } from '@/features/settings/language-picker';
import { DeleteAccountCard, ExportDataCard } from '@/features/settings/data-controls';
import { ThemePreferencePicker } from '@/features/theme/theme-preference-picker';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate } from '@/lib/utils';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Profile' };

/**
 * Profile — the whole of settings.
 *
 * There is no page heading and no avatar: being here already means you are on
 * your profile, and RUYA identifies you by initials. The account block states
 * which account this is, then the controls follow in the order they are likely
 * to be needed. Sign out sits in its own section above the destructive
 * controls, so it is never mistaken for one of them.
 */
export default async function ProfilePage() {
  const user = await requireUser('/profile');
  const { t, locale } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-9 py-8 sm:py-12">
      {/* Account */}
      <section>
        <h2 className="ruya-eyebrow mb-3">{t('settings.account')}</h2>
        <Card variant="default" padding="lg">
          <dl className="mb-5 space-y-2.5 border-b border-border pb-5">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-small text-subtle">{t('auth.email')}</dt>
              <dd className="min-w-0 truncate text-small text-foreground">{user.email}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-small text-subtle">{t('profile.memberSinceLabel')}</dt>
              <dd className="text-small text-foreground">
                {formatDate(user.createdAt, locale, { month: 'long', year: 'numeric' })}
              </dd>
            </div>
            {user.tier === 'PLUS' || !user.emailVerified ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {user.tier === 'PLUS' ? (
                  <Badge variant="accent">{t('subscription.plus')}</Badge>
                ) : null}
                {!user.emailVerified ? (
                  <Badge variant="warning">{t('auth.verifyEmailTitle')}</Badge>
                ) : null}
              </div>
            ) : null}
          </dl>

          <AccountForm name={user.name} />
        </Card>
      </section>

      {/* Reading history */}
      <section>
        <h2 className="ruya-eyebrow mb-3">{t('nav.history')}</h2>
        <ProfileRow
          href="/history"
          icon={History}
          title={t('profile.readingHistory')}
          description={t('profile.readingHistoryBody')}
        />
      </section>

      {/* Appearance */}
      <section>
        <h2 className="ruya-eyebrow mb-3">{t('theme.sectionTitle')}</h2>
        <Card variant="default" padding="lg">
          <ThemePreferencePicker />
        </Card>
      </section>

      {/* Language */}
      <section>
        <h2 className="ruya-eyebrow mb-3">{t('settings.language')}</h2>
        <Card variant="default" padding="lg">
          <LanguagePicker />
        </Card>
      </section>

      {/* Sign out — its own section, well clear of the danger zone below. */}
      <section className="border-t border-border pt-8">
        <SignOutButton />
      </section>

      {/* Privacy and data */}
      <section className="space-y-3">
        <h2 className="ruya-eyebrow">{t('settings.privacy')}</h2>
        <ExportDataCard />
        <DeleteAccountCard />
      </section>

      <p className="pb-4 text-[0.6875rem] leading-relaxed text-subtle">
        {t('landing.disclaimer')}{' '}
        <Link
          href="/privacy"
          className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
        >
          {t('legal.privacyTitle')}
        </Link>
      </p>
    </Container>
  );
}
