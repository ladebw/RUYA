import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { getTranslator } from '@/lib/i18n/translator';

export interface SettingsSectionLink {
  href: string;
  labelKey: string;
  descriptionKey: string;
}

export async function SettingsNav({
  sections,
  activeHref,
}: {
  sections: readonly SettingsSectionLink[];
  activeHref?: string;
}) {
  const t = await getTranslator();

  return (
    <nav aria-label={t('settings.title')} className="space-y-1.5">
      {sections.map((section) => {
        const active = activeHref === section.href;
        return (
          <Link key={section.href} href={section.href} className="block">
            <Card
              variant={active ? 'elevated' : 'quiet'}
              padding="sm"
              className={active ? 'border-accent/40' : undefined}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-small font-medium text-foreground">{t(section.labelKey)}</p>
                  <p className="mt-0.5 text-[0.6875rem] text-subtle">
                    {t(section.descriptionKey)}
                  </p>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-subtle rtl:rotate-180"
                  aria-hidden="true"
                />
              </div>
            </Card>
          </Link>
        );
      })}
    </nav>
  );
}

/** Sections shown on the Profile screen. */
export const PROFILE_SECTIONS: readonly SettingsSectionLink[] = [
  {
    href: '/profile/edit',
    labelKey: 'profile.editProfile',
    descriptionKey: 'profile.personalization',
  },
  {
    href: '/profile/appearance',
    labelKey: 'settings.appearance',
    descriptionKey: 'theme.sectionDescription',
  },
  {
    href: '/settings/notifications',
    labelKey: 'settings.notifications',
    descriptionKey: 'notifications.subtitle',
  },
  {
    href: '/settings/privacy',
    labelKey: 'settings.privacy',
    descriptionKey: 'legal.privacyBody',
  },
  {
    href: '/settings/data',
    labelKey: 'profile.data',
    descriptionKey: 'settings.exportHint',
  },
  {
    href: '/profile/subscription',
    labelKey: 'subscription.title',
    descriptionKey: 'subscription.usage',
  },
  {
    href: '/settings/dreams',
    labelKey: 'settings.dreamPreferences',
    descriptionKey: 'profile.defaultStyle',
  },
  {
    href: '/settings/language',
    labelKey: 'settings.language',
    descriptionKey: 'onboarding.languageBody',
  },
  { href: '/about', labelKey: 'profile.about', descriptionKey: 'legal.aboutBody' },
  { href: '/help', labelKey: 'profile.help', descriptionKey: 'legal.helpBody' },
];

/** Sections shown on the Settings screen. */
export const SETTINGS_SECTIONS: readonly SettingsSectionLink[] = [
  { href: '/settings', labelKey: 'settings.general', descriptionKey: 'settings.title' },
  {
    href: '/profile/edit',
    labelKey: 'settings.account',
    descriptionKey: 'profile.personalization',
  },
  {
    href: '/profile/appearance',
    labelKey: 'settings.appearance',
    descriptionKey: 'theme.sectionDescription',
  },
  {
    href: '/settings/language',
    labelKey: 'settings.language',
    descriptionKey: 'onboarding.languageBody',
  },
  {
    href: '/settings/notifications',
    labelKey: 'settings.notifications',
    descriptionKey: 'notifications.subtitle',
  },
  {
    href: '/settings/dreams',
    labelKey: 'settings.dreamPreferences',
    descriptionKey: 'profile.defaultStyle',
  },
  {
    href: '/settings/privacy',
    labelKey: 'settings.privacy',
    descriptionKey: 'legal.privacyBody',
  },
  {
    href: '/settings/data',
    labelKey: 'settings.export',
    descriptionKey: 'settings.exportHint',
  },
];
