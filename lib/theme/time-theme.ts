import {
  DEFAULT_THEME_PREFERENCE,
  type TimeTheme,
  type TimeThemePeriod,
  type ThemePreference,
} from './types';

/**
 * RUYA is lit by four atmospheres across the day. The boundaries are local
 * wall-clock hours:
 *
 *   NIGHT  20:00 – 04:59
 *   DAWN   05:00 – 07:59
 *   DAY    08:00 – 16:59
 *   DUSK   17:00 – 19:59
 */
export const THEME_BOUNDARY_HOURS = [5, 8, 17, 20] as const;

export const TIME_THEME_PERIODS: Record<TimeTheme, TimeThemePeriod> = {
  dawn: {
    theme: 'dawn',
    startHour: 5,
    rangeLabel: '05:00 – 07:59',
    label: 'Dawn',
    mood: 'quiet, soft, awakening',
    description: 'Warm pale ivory with a sunrise undertone.',
  },
  day: {
    theme: 'day',
    startHour: 8,
    rangeLabel: '08:00 – 16:59',
    label: 'Day',
    mood: 'clean, calm, focused',
    description: "RUYA's clear warm ivory daylight workspace.",
  },
  dusk: {
    theme: 'dusk',
    startHour: 17,
    rangeLabel: '17:00 – 19:59',
    label: 'Dusk',
    mood: 'reflective, warm, transitional',
    description: 'Warmer beige surfaces with restrained bronze light.',
  },
  night: {
    theme: 'night',
    startHour: 20,
    rangeLabel: '20:00 – 04:59',
    label: 'Night',
    description: 'Deep, quiet surfaces made for recording dreams.',
    mood: 'deep, peaceful, intimate',
  },
};

/** Ordered from dawn to night, for pickers and documentation. */
export const ORDERED_TIME_THEMES: readonly TimeTheme[] = ['dawn', 'day', 'dusk', 'night'];

/**
 * Map a local hour (0–23) to its atmosphere.
 * Pure and total — any integer hour resolves to a theme.
 */
export function getTimeThemeForHour(hour: number): TimeTheme {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 8) return 'dawn';
  if (normalized >= 8 && normalized < 17) return 'day';
  if (normalized >= 17 && normalized < 20) return 'dusk';
  return 'night';
}

/** Resolve the atmosphere for a moment in time, using **local** hours. */
export function getTimeTheme(date: Date = new Date()): TimeTheme {
  return getTimeThemeForHour(date.getHours());
}

/**
 * The next instant at which the automatic atmosphere changes.
 * Always strictly in the future relative to `date`.
 */
export function getNextThemeBoundary(date: Date = new Date()): Date {
  const boundary = new Date(date.getTime());
  boundary.setMinutes(0, 0, 0);

  const nextHour = THEME_BOUNDARY_HOURS.find((hour) => hour > date.getHours());

  if (nextHour === undefined) {
    boundary.setDate(boundary.getDate() + 1);
    boundary.setHours(THEME_BOUNDARY_HOURS[0] ?? 5, 0, 0, 0);
  } else {
    boundary.setHours(nextHour, 0, 0, 0);
  }

  return boundary;
}

/** Milliseconds until the next automatic atmosphere change (always > 0). */
export function msUntilNextThemeBoundary(date: Date = new Date()): number {
  return Math.max(0, getNextThemeBoundary(date).getTime() - date.getTime());
}

/**
 * Combine the user's preference with the clock.
 * A manual choice always wins; `automatic` follows local time.
 */
export function resolveTheme(
  preference: ThemePreference = DEFAULT_THEME_PREFERENCE,
  date: Date = new Date(),
): TimeTheme {
  if (preference === 'automatic') return getTimeTheme(date);
  return preference;
}

/**
 * Contextual greeting used in a couple of places only (Home hero, night
 * composer). Kept deliberately sparse so RUYA never narrates the clock.
 */
export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Still awake?';
}

export function describeThemePreference(preference: ThemePreference): string {
  if (preference === 'automatic') return 'Automatic — follows your local time';
  return TIME_THEME_PERIODS[preference].label;
}
