import {
  BookMarked,
  Compass,
  Home,
  LineChart,
  Search,
  Settings,
  Sparkles,
  User,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  /** Translation key resolved at render time. */
  labelKey: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (max five, by design). */
  primary: boolean;
  /** Marks the item active for nested routes. */
  match?: string[];
}

/**
 * The five primary destinations, in the order they appear in the mobile bottom
 * navigation. Everything else lives behind the header and the desktop sidebar.
 */
export const PRIMARY_NAV: NavItem[] = [
  { href: '/home', labelKey: 'nav.home', icon: Home, primary: true },
  { href: '/dreams', labelKey: 'nav.dreams', icon: BookMarked, primary: true, match: ['/dreams', '/journal'] },
  { href: '/interpret', labelKey: 'nav.interpret', icon: Sparkles, primary: true },
  { href: '/insights', labelKey: 'nav.insights', icon: LineChart, primary: true },
  { href: '/profile', labelKey: 'nav.profile', icon: User, primary: true, match: ['/profile', '/settings'] },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: '/symbols', labelKey: 'nav.symbols', icon: Compass, primary: false },
  { href: '/intuition', labelKey: 'nav.intuition', icon: Sparkles, primary: false },
  { href: '/search', labelKey: 'common.search', icon: Search, primary: false },
  { href: '/settings', labelKey: 'nav.settings', icon: Settings, primary: false },
];

export function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.href === '/home') return pathname === '/home';
  const prefixes = item.match ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
