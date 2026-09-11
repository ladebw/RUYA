'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { cn } from '@/lib/utils';

/**
 * Mobile bottom navigation — the primary way through RUYA on a phone.
 *
 * Honours the device safe area, uses 44px+ tap targets, and never causes
 * horizontal overflow at 360px.
 */
export function MobileBottomNav({ showInterpret = true }: { showInterpret?: boolean }) {
  const pathname = usePathname();
  const t = useT();

  const items = PRIMARY_NAV.filter((item) => showInterpret || item.href !== '/interpret');

  return (
    <nav
      aria-label={t('nav.mainNavigation')}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 border-t border-border bg-chrome backdrop-blur-md md:hidden',
        'pb-[env(safe-area-inset-bottom,0px)]',
      )}
    >
      <ul className="mx-auto flex h-[4.75rem] max-w-lg items-stretch">
        {items.map((item) => {
          const active = isActivePath(pathname, item);
          const Icon = item.icon;
          const isInterpret = item.href === '/interpret';

          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex h-full flex-col items-center justify-center gap-1 px-1 transition-colors duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                  active ? 'text-accent-strong' : 'text-subtle hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex items-center justify-center rounded-full transition-all duration-250 ease-ruya',
                    isInterpret ? 'size-10' : 'size-8',
                    isInterpret && 'bg-primary text-primary-foreground shadow-ruya-sm',
                    isInterpret && active && 'ring-2 ring-accent ring-offset-2 ring-offset-background',
                  )}
                >
                  <Icon
                    className={cn(isInterpret ? 'size-4.5' : 'size-[1.15rem]')}
                    strokeWidth={active ? 2.1 : 1.7}
                    aria-hidden="true"
                  />
                </span>
                <span className="max-w-full truncate text-[0.6875rem] font-medium leading-none">
                  {t(item.labelKey)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
