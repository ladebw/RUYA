import { History, Home, User, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  /** Translation key resolved at render time. */
  labelKey: string;
  icon: LucideIcon;
  /** Marks the item active for nested routes. */
  match?: string[];
}

/**
 * The whole of RUYA's navigation.
 *
 * Three destinations, because there are three things a reader does: ask for a
 * reading, look back at one, or change something about their account. Symbols,
 * insights, journal, intuition, search and notifications are no longer
 * destinations — what was worth keeping from them now lives inside a reading.
 */
export const PRIMARY_NAV: NavItem[] = [
  { href: '/home', labelKey: 'nav.home', icon: Home },
  { href: '/history', labelKey: 'nav.history', icon: History, match: ['/history', '/reading'] },
  {
    href: '/profile',
    labelKey: 'nav.profile',
    icon: User,
    match: ['/profile'],
  },
];

export function isActivePath(pathname: string, item: NavItem): boolean {
  const prefixes = item.match ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
