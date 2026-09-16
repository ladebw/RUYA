'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';

import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { cn } from '@/lib/utils';

export interface DesktopSidebarProps {
  isAdmin: boolean;
  tier: 'FREE' | 'PLUS';
}

/**
 * Desktop navigation: the same three destinations as the mobile bar, plus the
 * administrator entrance when it applies. Nothing else.
 */
export function DesktopSidebar({ isAdmin, tier }: DesktopSidebarProps) {
  const pathname = usePathname();
  const t = useT();

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-e border-border bg-surface/50 md:flex">
      <div className="flex h-16 items-center px-6">
        <Logo href="/interpret" size="sm" />
      </div>

      <nav className="flex-1 px-3" aria-label={t('nav.mainNavigation')}>
        <ul className="space-y-0.5">
          {PRIMARY_NAV.map((item) => {
            const active = isActivePath(pathname, item);
            const Icon = item.icon;
            const primary = item.primary === true;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-ruya px-3 py-2.5 text-small transition-colors duration-200',
                    active
                      ? 'bg-surface-elevated text-foreground shadow-ruya-xs'
                      : 'text-muted hover:bg-surface-sunken hover:text-foreground',
                    primary ? 'font-semibold text-accent-strong' : 'font-medium',
                    primary && active && 'bg-accent-soft',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4',
                      primary || active ? 'text-accent-strong' : 'text-subtle',
                    )}
                    strokeWidth={primary || active ? 2.1 : 1.7}
                    aria-hidden="true"
                  />
                  {t(item.labelKey)}
                </Link>
              </li>
            );
          })}
        </ul>

        {isAdmin ? (
          <div className="mt-6 border-t border-border pt-4">
            <Link
              href="/admin"
              className={cn(
                'flex items-center gap-3 rounded-ruya px-3 py-2.5 text-small font-medium transition-colors',
                pathname.startsWith('/admin')
                  ? 'bg-surface-elevated text-foreground shadow-ruya-xs'
                  : 'text-muted hover:bg-surface-sunken hover:text-foreground',
              )}
            >
              <ShieldCheck className="size-4 text-accent-strong" aria-hidden="true" />
              {t('admin.title')}
            </Link>
          </div>
        ) : null}
      </nav>

      <div className="border-t border-border p-4">
        {tier === 'PLUS' ? (
          <Badge variant="accent" size="sm">
            {t('subscription.plus')}
          </Badge>
        ) : null}
      </div>
    </aside>
  );
}
