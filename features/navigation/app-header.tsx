'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  User,
} from 'lucide-react';
import { useTransition } from 'react';

import { Logo } from '@/components/brand/logo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserAvatar } from '@/components/ui/primitives';
import { logoutAction } from '@/features/auth/actions';
import { useT } from '@/features/i18n/i18n-provider';
import { useTheme } from '@/features/theme/theme-provider';
import { ORDERED_TIME_THEMES, type TimeTheme } from '@/lib/theme';

const THEME_ICONS: Record<TimeTheme, typeof Sun> = {
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  night: Moon,
};

export interface AppHeaderProps {
  user: { name: string; email: string; image: string | null; role: 'USER' | 'ADMIN' };
}

/**
 * Header.
 *
 * The wordmark on mobile, and one menu: the account, the atmosphere, and the
 * way out. Search and notifications are gone — a reading is reached from
 * History, and nothing in RUYA needs to interrupt anyone.
 */
export function AppHeader({ user }: AppHeaderProps) {
  const t = useT();
  const router = useRouter();
  const { preference, setPreference, theme } = useTheme();
  const [signingOut, startSignOut] = useTransition();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-chrome backdrop-blur-md">
      <div className="ruya-safe-top">
        <div className="mx-auto flex h-14 w-full items-center gap-3 px-4 sm:h-16 sm:px-6">
          <div className="md:hidden">
            <Logo href="/home" size="sm" />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t('profile.title')}
                className="ms-auto flex size-10 items-center justify-center rounded-ruya transition-colors hover:bg-surface-sunken"
              >
                <UserAvatar name={user.name} src={user.image} className="size-7" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />

              <DropdownMenuItem asChild>
                <Link href="/profile">
                  <User />
                  {t('profile.title')}
                </Link>
              </DropdownMenuItem>

              {user.role === 'ADMIN' ? (
                <DropdownMenuItem asChild>
                  <Link href="/admin">
                    <ShieldCheck />
                    {t('admin.title')}
                  </Link>
                </DropdownMenuItem>
              ) : null}

              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t('theme.label')}</DropdownMenuLabel>

              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  setPreference('automatic');
                }}
                className={preference === 'automatic' ? 'text-accent-strong' : undefined}
              >
                <Sparkles />
                {t('theme.automatic')}
              </DropdownMenuItem>

              {ORDERED_TIME_THEMES.map((item) => {
                const Icon = THEME_ICONS[item];
                return (
                  <DropdownMenuItem
                    key={item}
                    onSelect={(event) => {
                      event.preventDefault();
                      setPreference(item);
                    }}
                    className={preference === item ? 'text-accent-strong' : undefined}
                  >
                    <Icon />
                    {t(`theme.${item}`)}
                    {preference === 'automatic' && theme === item ? (
                      <span className="ms-auto size-1.5 rounded-full bg-accent" aria-hidden="true" />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}

              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="danger"
                onSelect={(event) => {
                  event.preventDefault();
                  startSignOut(async () => {
                    await logoutAction();
                    router.refresh();
                  });
                }}
              >
                <LogOut />
                {signingOut ? t('common.loading') : t('auth.signOut')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
