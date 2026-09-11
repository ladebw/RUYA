'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { cn } from '@/lib/utils';

/**
 * Mobile bottom navigation — three destinations, generously spaced.
 *
 * Honours the device safe area and keeps every target well above 44px.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav
      aria-label={t('nav.mainNavigation')}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 border-t border-border bg-chrome backdrop-blur-md md:hidden',
        'pb-[env(safe-area-inset-bottom,0px)]',
      )}
    >
      <ul className="mx-auto flex h-[4.25rem] max-w-md items-stretch">
        {PRIMARY_NAV.map((item) => {
          const active = isActivePath(pathname, item);
          const Icon = item.icon;

          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex h-full flex-col items-center justify-center gap-1.5 px-2 transition-colors duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                  active ? 'text-accent-strong' : 'text-subtle hover:text-foreground',
                )}
              >
                <Icon
                  className="size-[1.35rem]"
                  strokeWidth={active ? 2.1 : 1.6}
                  aria-hidden="true"
                />
                <span className="text-[0.6875rem] font-medium leading-none">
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
