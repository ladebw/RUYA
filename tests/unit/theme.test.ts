import { describe, expect, it } from 'vitest';

import {
  TIME_THEME_PERIODS,
  getNextThemeBoundary,
  getTimeGreeting,
  getTimeTheme,
  getTimeThemeForHour,
  msUntilNextThemeBoundary,
  resolveTheme,
} from '@/lib/theme/time-theme';
import { isThemePreference, isTimeTheme } from '@/lib/theme/types';

function at(hour: number, minute = 0, second = 0, day = 15): Date {
  return new Date(2025, 5, day, hour, minute, second, 0);
}

describe('getTimeThemeForHour', () => {
  /**
   * The boundary table from the specification. These are the cases that decide
   * whether RUYA looks right at 04:59, 05:00, 07:59, 08:00, 16:59, 17:00,
   * 19:59, 20:00, 23:59 and 00:00.
   */
  const cases: Array<[number, string]> = [
    [0, 'night'],
    [1, 'night'],
    [4, 'night'],
    [4.99 as unknown as number, 'night'],
    [5, 'dawn'],
    [6, 'dawn'],
    [7, 'dawn'],
    [8, 'day'],
    [12, 'day'],
    [16, 'day'],
    [17, 'dusk'],
    [18, 'dusk'],
    [19, 'dusk'],
    [20, 'night'],
    [21, 'night'],
    [23, 'night'],
  ];

  for (const [hour, expected] of cases) {
    it(`${hour}:00 → ${expected}`, () => {
      expect(getTimeThemeForHour(hour)).toBe(expected);
    });
  }

  it('wraps out-of-range hours', () => {
    expect(getTimeThemeForHour(24)).toBe('night');
    expect(getTimeThemeForHour(29)).toBe('dawn');
    expect(getTimeThemeForHour(-1)).toBe('night');
  });
});

describe('getTimeTheme', () => {
  it('04:59 → night', () => {
    expect(getTimeTheme(at(4, 59))).toBe('night');
  });

  it('05:00 → dawn', () => {
    expect(getTimeTheme(at(5, 0))).toBe('dawn');
  });

  it('07:59 → dawn', () => {
    expect(getTimeTheme(at(7, 59))).toBe('dawn');
  });

  it('08:00 → day', () => {
    expect(getTimeTheme(at(8, 0))).toBe('day');
  });

  it('16:59 → day', () => {
    expect(getTimeTheme(at(16, 59))).toBe('day');
  });

  it('17:00 → dusk', () => {
    expect(getTimeTheme(at(17, 0))).toBe('dusk');
  });

  it('19:59 → dusk', () => {
    expect(getTimeTheme(at(19, 59))).toBe('dusk');
  });

  it('20:00 → night', () => {
    expect(getTimeTheme(at(20, 0))).toBe('night');
  });

  it('23:59 → night', () => {
    expect(getTimeTheme(at(23, 59))).toBe('night');
  });

  it('00:00 → night', () => {
    expect(getTimeTheme(at(0, 0))).toBe('night');
  });
});

describe('getNextThemeBoundary', () => {
  it('is always strictly in the future', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const minute of [0, 30, 59]) {
        const now = at(hour, minute);
        const boundary = getNextThemeBoundary(now);
        expect(boundary.getTime()).toBeGreaterThan(now.getTime());
      }
    }
  });

  it('returns 05:00 the same day just after midnight', () => {
    const boundary = getNextThemeBoundary(at(0, 30));
    expect(boundary.getHours()).toBe(5);
    expect(boundary.getDate()).toBe(15);
  });

  it('returns 08:00 from 05:00 exactly', () => {
    const boundary = getNextThemeBoundary(at(5, 0));
    expect(boundary.getHours()).toBe(8);
    expect(boundary.getDate()).toBe(15);
  });

  it('returns 17:00 from 08:00 exactly', () => {
    const boundary = getNextThemeBoundary(at(8, 0));
    expect(boundary.getHours()).toBe(17);
  });

  it('returns 20:00 from 17:00 exactly', () => {
    const boundary = getNextThemeBoundary(at(17, 0));
    expect(boundary.getHours()).toBe(20);
  });

  it('rolls to 05:00 the next day from 20:00 exactly', () => {
    const boundary = getNextThemeBoundary(at(20, 0));
    expect(boundary.getHours()).toBe(5);
    expect(boundary.getDate()).toBe(16);
  });

  it('rolls to the next day from 23:59', () => {
    const boundary = getNextThemeBoundary(at(23, 59));
    expect(boundary.getHours()).toBe(5);
    expect(boundary.getDate()).toBe(16);
  });

  it('rolls across a month end', () => {
    const boundary = getNextThemeBoundary(new Date(2025, 5, 30, 23, 30));
    expect(boundary.getMonth()).toBe(6);
    expect(boundary.getDate()).toBe(1);
    expect(boundary.getHours()).toBe(5);
  });

  it('lands exactly on the boundary hour', () => {
    const boundary = getNextThemeBoundary(at(6, 37, 22));
    expect(boundary.getMinutes()).toBe(0);
    expect(boundary.getSeconds()).toBe(0);
    expect(boundary.getMilliseconds()).toBe(0);
    expect(boundary.getHours()).toBe(8);
  });

  it('changes to the theme that boundary introduces', () => {
    const now = at(7, 30);
    const boundary = getNextThemeBoundary(now);
    expect(getTimeTheme(now)).toBe('dawn');
    expect(getTimeTheme(boundary)).toBe('day');
  });
});

describe('msUntilNextThemeBoundary', () => {
  it('is positive and never exceeds the longest period (night is nine hours)', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const delay = msUntilNextThemeBoundary(at(hour, 15));
      expect(delay).toBeGreaterThan(0);
      expect(delay).toBeLessThanOrEqual(9 * 60 * 60 * 1000);
    }
  });

  it('is one minute from 04:59 to 05:00', () => {
    expect(msUntilNextThemeBoundary(at(4, 59))).toBe(60_000);
  });
});

describe('resolveTheme', () => {
  it('follows the clock when automatic', () => {
    expect(resolveTheme('automatic', at(6))).toBe('dawn');
    expect(resolveTheme('automatic', at(12))).toBe('day');
    expect(resolveTheme('automatic', at(18))).toBe('dusk');
    expect(resolveTheme('automatic', at(23))).toBe('night');
  });

  it('honours a manual choice at any hour', () => {
    expect(resolveTheme('night', at(12))).toBe('night');
    expect(resolveTheme('dawn', at(23))).toBe('dawn');
    expect(resolveTheme('day', at(3))).toBe('day');
    expect(resolveTheme('dusk', at(9))).toBe('dusk');
  });
});

describe('theme metadata', () => {
  it('describes every theme with a contiguous 24-hour range', () => {
    const starts = Object.values(TIME_THEME_PERIODS)
      .map((period) => period.startHour)
      .sort((a, b) => a - b);
    expect(starts).toEqual([5, 8, 17, 20]);
  });

  it('validates theme and preference values', () => {
    expect(isTimeTheme('night')).toBe(true);
    expect(isTimeTheme('twilight')).toBe(false);
    expect(isThemePreference('automatic')).toBe(true);
    expect(isThemePreference('dusk')).toBe(true);
    expect(isThemePreference('blue')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });
});

describe('getTimeGreeting', () => {
  it('greets appropriately across the day', () => {
    expect(getTimeGreeting(at(7))).toBe('Good morning');
    expect(getTimeGreeting(at(14))).toBe('Good afternoon');
    expect(getTimeGreeting(at(19))).toBe('Good evening');
    expect(getTimeGreeting(at(23))).toBe('Still awake?');
    expect(getTimeGreeting(at(2))).toBe('Still awake?');
  });
});
