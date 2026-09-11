'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { cn } from '@/lib/utils';

/**
 * Mobile bottom navigation.
 *
 * Three destinations. The middle one is the action the product exists for, so
 * it carries RUYA's gold accent in a soft roundel — more present than its
 * neighbours, but the same size language as the rest of the app. No gradients,
 * no oversized button.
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
      <ul className="mx-auto flex h-[4.5rem] max-w-md items-stretch">
        {PRIMARY_NAV.map((item) => {
          const active = isActivePath(pathname, item);
          const Icon = item.icon;
          const primary = item.primary === true;

          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex h-full flex-col items-center justify-center gap-1 px-1 transition-colors duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                  primary
                    ? 'text-accent-strong'
                    : active
                      ? 'text-foreground'
                      : 'text-subtle hover:text-foreground',
                )}
              >
                {primary ? (
                  <span
                    className={cn(
                      'flex size-10 items-center justify-center rounded-full border transition-all duration-250 ease-ruya',
                      active
                        ? 'border-accent bg-accent-soft ring-2 ring-accent/45 ring-offset-2 ring-offset-background'
                        : 'border-accent/40 bg-accent-soft',
                    )}
                  >
                    <Icon className="size-[1.3rem]" strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="flex size-10 items-center justify-center">
                    <Icon
                      className="size-[1.35rem]"
                      strokeWidth={active ? 2.1 : 1.6}
                      aria-hidden="true"
                    />
                  </span>
                )}

                <span
                  className={cn(
                    'text-[0.6875rem] leading-none',
                    primary || active ? 'font-semibold' : 'font-medium',
                  )}
                >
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
