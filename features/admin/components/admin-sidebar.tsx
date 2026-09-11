'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BookMarked,
  Compass,
  CreditCard,
  Flag,
  LayoutDashboard,
  Moon,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  href: string;
  /** Exact-match route: `/admin` must not stay active on `/admin/users`. */
  exact?: boolean;
  icon: LucideIcon;
  labelKey: string;
}

const ADMIN_NAV: AdminNavItem[] = [
  { href: '/admin', exact: true, icon: LayoutDashboard, labelKey: 'admin.overview' },
  { href: '/admin/users', icon: Users, labelKey: 'admin.users' },
  { href: '/admin/dreams', icon: Moon, labelKey: 'admin.dreams' },
  { href: '/admin/ai', icon: Sparkles, labelKey: 'admin.ai' },
  { href: '/admin/references', icon: BookMarked, labelKey: 'admin.references' },
  { href: '/admin/symbols', icon: Compass, labelKey: 'admin.symbols' },
  { href: '/admin/subscriptions', icon: CreditCard, labelKey: 'admin.subscriptions' },
  { href: '/admin/content', icon: Flag, labelKey: 'admin.content' },
  { href: '/admin/reports', icon: ShieldAlert, labelKey: 'admin.reports' },
  { href: '/admin/analytics', icon: BarChart3, labelKey: 'admin.analytics' },
  { href: '/admin/settings', icon: Settings, labelKey: 'admin.settings' },
  { href: '/admin/system', icon: Activity, labelKey: 'admin.system' },
];

function isActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function AdminNavList({ layout = 'stack' }: { layout?: 'stack' | 'rail' }) {
  const pathname = usePathname();
  const t = useT();
  const rail = layout === 'rail';

  return (
    <ul className={cn(rail ? 'flex items-center gap-1.5' : 'space-y-0.5')}>
      {ADMIN_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <li key={item.href} className={cn(rail && 'shrink-0')}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center rounded-ruya text-small font-medium transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                rail ? 'h-9 gap-2 whitespace-nowrap px-3' : 'gap-3 px-3 py-2.5',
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
              {active && !rail ? (
                <span className="ms-auto size-1.5 rounded-full bg-accent" aria-hidden="true" />
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Desktop sidebar for the administrator panel. */
export function AdminSidebar({ email }: { email: string }) {
  const t = useT();

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-border bg-surface/50 md:flex">
      <div className="flex h-16 items-center gap-2 px-6">
        <Logo href="/admin" size="sm" />
        <Badge variant="accent" size="sm">
          {t('admin.title')}
        </Badge>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label={t('admin.title')}>
        <p className="ruya-eyebrow px-3 pb-2">{t('admin.title')}</p>
        <AdminNavList />

        <div className="mt-5 border-t border-border pt-4">
          <Link
            href="/home"
            className={cn(
              'flex items-center gap-3 rounded-ruya px-3 py-2.5 text-small font-medium text-muted',
              'transition-colors duration-200 hover:bg-surface-sunken hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            )}
          >
            <Moon className="size-4 text-subtle" aria-hidden="true" />
            {t('nav.home')}
          </Link>
        </div>
      </nav>

      <div className="border-t border-border p-4">
        <p className="truncate text-micro text-subtle">{email}</p>
      </div>
    </aside>
  );
}

/**
 * Mobile top bar: the RUYA wordmark, a horizontally scrollable admin rail and
 * the way back to the product. Never overflows at 360px.
 */
export function AdminMobileBar() {
  const t = useT();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-chrome backdrop-blur-md md:hidden">
      <div className="ruya-safe-top">
        <div className="flex items-center gap-3 px-4 pt-3">
          <Logo href="/admin" size="sm" />
          <Badge variant="accent" size="sm">
            {t('admin.title')}
          </Badge>
          <Link
            href="/home"
            className="ms-auto inline-flex h-8 items-center gap-1.5 rounded-ruya-sm border border-border bg-surface px-3 text-small font-medium text-foreground shadow-ruya-xs"
          >
            <Moon className="size-3.5" aria-hidden="true" />
            {t('nav.home')}
          </Link>
        </div>

        <nav className="ruya-rail px-3 py-2.5" aria-label={t('admin.title')}>
          <AdminNavList layout="rail" />
        </nav>
      </div>
    </header>
  );
}
