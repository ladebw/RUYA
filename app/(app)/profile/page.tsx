import type { Metadata } from 'next';
import Link from 'next/link';
import { History } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { UserAvatar } from '@/components/ui/primitives';
import { Container, PageHeader } from '@/components/layout/page-header';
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
 * Account, reading history, appearance, language, privacy and data, and the
 * way out. Sign out sits in its own section above the destructive controls, so
 * it is never mistaken for one of them.
 */
export default async function ProfilePage() {
  const user = await requireUser('/profile');
  const { t, locale } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-9 py-8 sm:py-12">
      <PageHeader eyebrow={t('profile.title')} title={user.name} />

      {/* Identity */}
      <Card variant="elevated" padding="lg">
        <div className="flex items-center gap-4">
          <UserAvatar name={user.name} src={user.image} className="size-14" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-subheading font-medium text-foreground">{user.name}</p>
            <p className="truncate text-small text-muted">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {user.tier === 'PLUS' ? (
                <Badge variant="accent">{t('subscription.plus')}</Badge>
              ) : null}
              {!user.emailVerified ? (
                <Badge variant="warning">{t('auth.verifyEmailTitle')}</Badge>
              ) : null}
            </div>
          </div>
        </div>

        <p className="mt-4 text-[0.6875rem] text-subtle">
          {t('profile.memberSince', {
            date: formatDate(user.createdAt, locale, { month: 'long', year: 'numeric' }),
          })}
        </p>
      </Card>

      {/* Account */}
      <section>
        <h2 className="ruya-eyebrow mb-3">{t('settings.account')}</h2>
        <Card variant="default" padding="lg">
          <AccountForm name={user.name} image={user.image} />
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
