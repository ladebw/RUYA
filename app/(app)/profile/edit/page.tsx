import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container, PageHeader } from '@/components/layout/page-header';
import { ProfileForm } from '@/features/settings/settings-forms';
import { getLocaleContext } from '@/lib/i18n/server';
import { parseThemePreference } from '@/lib/theme/preference-map';
import { requireUser } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Edit profile' };

/** A bounded, useful timezone list; the account value is always included. */
function timezoneOptions(current: string): string[] {
  let zones: string[] = [];
  try {
    const supported = (
      Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf?.('timeZone');
    if (Array.isArray(supported)) zones = supported;
  } catch {
    zones = [];
  }

  if (zones.length === 0) {
    zones = [
      'UTC',
      'Europe/London',
      'Europe/Paris',
      'Europe/Berlin',
      'Africa/Cairo',
      'Africa/Casablanca',
      'Asia/Dubai',
      'Asia/Riyadh',
      'Asia/Karachi',
      'Asia/Kolkata',
      'Asia/Jakarta',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'America/Sao_Paulo',
      'Australia/Sydney',
    ];
  }

  return zones.includes(current) ? zones : [current, ...zones];
}

export default async function EditProfilePage() {
  const user = await requireUser('/profile/edit');
  const { t, locale } = await getLocaleContext();

  return (
    <Container size="narrow" className="space-y-6 py-6 sm:py-9">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link href="/profile">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t('profile.title')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('profile.title')}
        title={t('profile.editProfile')}
        description={t('profile.personalization')}
      />

      <Card variant="default" padding="lg">
        <ProfileForm
          initial={{
            name: user.name,
            image: user.image,
            locale,
            timezone: user.timezone,
            themePreference: parseThemePreference(user.themePreference),
            defaultInterpretationStyle: user.defaultInterpretationStyle,
          }}
          timezones={timezoneOptions(user.timezone)}
        />
      </Card>
    </Container>
  );
}
