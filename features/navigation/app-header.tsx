'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  LogOut,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  User,
} from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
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
import { QuickSearch } from '@/features/search/quick-search';
import { useTheme } from '@/features/theme/theme-provider';
import { ORDERED_TIME_THEMES, TIME_THEME_PERIODS, type TimeTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEME_ICONS: Record<TimeTheme, typeof Sun> = {
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  night: Moon,
};

export interface AppHeaderProps {
  user: { name: string; email: string; image: string | null; role: 'USER' | 'ADMIN' };
  unreadCount: number;
}

export function AppHeader({ user, unreadCount }: AppHeaderProps) {
  const t = useT();
  const router = useRouter();
  const { preference, setPreference, theme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();

  // ⌘K / Ctrl+K opens quick search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-chrome backdrop-blur-md">
        <div className="ruya-safe-top">
          <div className="mx-auto flex h-14 w-full items-center gap-3 px-4 sm:h-16 sm:px-6">
            <div className="md:hidden">
              <Logo href="/home" size="sm" />
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className={cn(
                'ms-auto hidden h-9 flex-1 items-center gap-2 rounded-ruya border border-border bg-surface px-3 text-small text-subtle',
                'transition-colors hover:border-border-strong hover:text-muted sm:flex sm:max-w-xs',
              )}
            >
              <Search className="size-3.5" aria-hidden="true" />
              {t('search.placeholder')}
              <kbd className="ms-auto rounded border border-border px-1.5 py-0.5 text-[0.625rem] text-subtle">
                ⌘K
              </kbd>
            </button>

            <div className="ms-auto flex items-center gap-1 sm:ms-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={t('common.search')}
                className="flex size-10 items-center justify-center rounded-ruya text-muted transition-colors hover:bg-surface-sunken hover:text-foreground sm:hidden"
              >
                <Search className="size-4.5" />
              </button>

              <Link
                href="/notifications"
                aria-label={t('nav.notifications')}
                className="relative flex size-10 items-center justify-center rounded-ruya text-muted transition-colors hover:bg-surface-sunken hover:text-foreground"
              >
                <Bell className="size-4.5" />
                {unreadCount > 0 ? (
                  <span className="absolute end-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.5625rem] font-semibold leading-4 text-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                ) : null}
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t('profile.title')}
                    className="flex size-10 items-center justify-center rounded-ruya transition-colors hover:bg-surface-sunken"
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
                  <DropdownMenuItem asChild>
                    <Link href="/settings">
                      <Settings />
                      {t('settings.title')}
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
        </div>
      </header>

      <QuickSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}

/** Small helper used by the settings page to render the atmosphere picker. */
export function ThemePreviewBadge({ theme }: { theme: TimeTheme }) {
  const Icon = THEME_ICONS[theme];
  return (
    <span className="inline-flex items-center gap-1.5 text-small text-muted">
      <Icon className="size-3.5 text-accent-strong" aria-hidden="true" />
      {TIME_THEME_PERIODS[theme].rangeLabel}
    </span>
  );
}

export { Button as HeaderButton };
