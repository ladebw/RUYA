import { Sparkles, User, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  /** Translation key resolved at render time. */
  labelKey: string;
  icon: LucideIcon;
  /** Marks the item active for nested routes. */
  match?: string[];
  /**
   * The primary action. Rendered with RUYA's gold accent so it reads as the
   * thing you came here to do, without being oversized.
   */
  primary?: boolean;
}

/**
 * The whole of RUYA's navigation.
 *
 * Interpret and Profile, and nothing else. Interpreting is the one action the
 * product exists for, so it carries the accent. Home is gone: the input is the
 * product's front door now, so a separate screen introducing it was a step
 * between the reader and the thing they came to do.
 *
 * Reading history is not a destination of its own either — it lives as a row on
 * Profile.
 */
export const PRIMARY_NAV: NavItem[] = [
  {
    href: '/interpret',
    labelKey: 'nav.interpret',
    icon: Sparkles,
    match: ['/interpret', '/reading'],
    primary: true,
  },
  {
    href: '/profile',
    labelKey: 'nav.profile',
    icon: User,
    match: ['/profile', '/history'],
  },
];

export function isActivePath(pathname: string, item: NavItem): boolean {
  const prefixes = item.match ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
