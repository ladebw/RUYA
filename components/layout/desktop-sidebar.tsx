'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';

import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, SECONDARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { cn } from '@/lib/utils';

export interface DesktopSidebarProps {
  isAdmin: boolean;
  tier: 'FREE' | 'PLUS';
  /** Rendered under the navigation, e.g. the usage meter. */
  footer?: React.ReactNode;
}

export function DesktopSidebar({ isAdmin, tier, footer }: DesktopSidebarProps) {
  const pathname = usePathname();
  const t = useT();

  const groups: Array<{ label: string; items: typeof PRIMARY_NAV }> = [
    { label: t('nav.mainNavigation'), items: PRIMARY_NAV },
    { label: t('common.more'), items: SECONDARY_NAV },
  ];

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-border bg-surface/50 md:flex">
      <div className="flex h-16 items-center px-6">
        <Logo href="/home" size="sm" />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label={t('nav.mainNavigation')}>
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="ruya-eyebrow px-3 pb-2">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActivePath(pathname, item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-ruya px-3 py-2.5 text-small font-medium transition-colors duration-200',
                        active
                          ? 'bg-surface-elevated text-foreground shadow-ruya-xs'
                          : 'text-muted hover:bg-surface-sunken hover:text-foreground',
                      )}
                    >
                      <Icon
                        className={cn('size-4', active ? 'text-accent-strong' : 'text-subtle')}
                        strokeWidth={active ? 2.1 : 1.7}
                        aria-hidden="true"
                      />
                      {t(item.labelKey)}
                      {active ? (
                        <span
                          className="ms-auto size-1.5 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {isAdmin ? (
          <div className="mb-5">
            <p className="ruya-eyebrow px-3 pb-2">{t('nav.admin')}</p>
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

      <div className="border-t border-border p-3">
        {footer}
        {tier === 'PLUS' ? (
          <Badge variant="accent" size="sm" className="mt-2">
            {t('subscription.plus')}
          </Badge>
        ) : null}
      </div>
    </aside>
  );
}
