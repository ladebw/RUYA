import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Contrast guard for RUYA's two themes.
 *
 * Switching to Dark must not leave a button with an unreadable label, so every
 * foreground/background token pair the UI actually renders is checked in BOTH
 * themes. This is the regression guard for the bug where a light-mode accent
 * pairing sat just under AA.
 *
 * Thresholds are WCAG 2.1 AA: 4.5:1 for normal text.
 */

const css = readFileSync('app/globals.css', 'utf8');

const AA = 4.5;

function readTokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, `token block not found: ${selector}`).toBeGreaterThan(-1);

  const open = css.indexOf('{', start);
  let depth = 0;
  let end = open;

  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        end = index;
        break;
      }
    }
  }

  const body = css.slice(open + 1, end);
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/(--ruya-[a-z0-9-]+):\s*([^;]+);/g)) {
    const name = match[1];
    const value = match[2];
    if (name && value) tokens[name] = value.trim();
  }
  return tokens;
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
  return 0.2126 * channel(r ?? 0) + 0.7152 * channel(g ?? 0) + 0.0722 * channel(b ?? 0);
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const [high, low] = a > b ? [a, b] : [b, a];
  return (high + 0.05) / (low + 0.05);
}

const themes = {
  light: readTokens(":root,\n[data-theme='light'] {"),
  dark: readTokens("[data-theme='dark'] {"),
};

/**
 * Every surface/label pairing the components actually render.
 * `label` is only used in failure messages.
 */
const PAIRS: Array<{ label: string; bg: string; fg: string }> = [
  { label: 'primary button', bg: '--ruya-primary', fg: '--ruya-primary-text' },
  { label: 'primary button hover', bg: '--ruya-primary-hover', fg: '--ruya-primary-text' },
  { label: 'secondary button / card', bg: '--ruya-surface', fg: '--ruya-text' },
  { label: 'secondary button hover', bg: '--ruya-surface-sunken', fg: '--ruya-text' },
  { label: 'outline button on page', bg: '--ruya-background', fg: '--ruya-text' },
  { label: 'outline button on subtle', bg: '--ruya-background-subtle', fg: '--ruya-text' },
  { label: 'ghost button', bg: '--ruya-surface', fg: '--ruya-text-muted' },
  { label: 'accent button / chip / badge', bg: '--ruya-accent-soft', fg: '--ruya-accent-strong' },
  {
    label: 'gold read button',
    bg: '--ruya-accent',
    fg: '--ruya-accent-foreground',
  },
  {
    label: 'gold read button disabled',
    bg: '--ruya-accent-soft',
    fg: '--ruya-text-muted',
  },
  {
    label: 'explore card arrow hover',
    bg: '--ruya-accent-strong',
    fg: '--ruya-background',
  },
  { label: 'accent link on page', bg: '--ruya-background', fg: '--ruya-accent-strong' },
  { label: 'accent link on card', bg: '--ruya-surface', fg: '--ruya-accent-strong' },
  { label: 'danger button', bg: '--ruya-danger', fg: '--ruya-danger-text' },
  { label: 'danger outline button', bg: '--ruya-surface', fg: '--ruya-danger-strong' },
  { label: 'danger outline hover', bg: '--ruya-danger-soft', fg: '--ruya-danger-strong' },
  { label: 'danger badge', bg: '--ruya-danger-soft', fg: '--ruya-danger-strong' },
  { label: 'success badge', bg: '--ruya-success-soft', fg: '--ruya-success' },
  { label: 'warning badge', bg: '--ruya-warning-soft', fg: '--ruya-warning' },
  { label: 'input placeholder', bg: '--ruya-surface', fg: '--ruya-text-subtle' },
  { label: 'meta text on card', bg: '--ruya-surface', fg: '--ruya-text-muted' },
  { label: 'meta text on sunken', bg: '--ruya-surface-sunken', fg: '--ruya-text-subtle' },
  { label: 'chip muted', bg: '--ruya-surface-sunken', fg: '--ruya-text-muted' },
  { label: 'elevated card', bg: '--ruya-surface-elevated', fg: '--ruya-text' },
  { label: 'body text on page', bg: '--ruya-background', fg: '--ruya-text-muted' },
];

describe('theme token blocks', () => {
  it('defines exactly the light and dark blocks', () => {
    expect(css).toContain(":root,\n[data-theme='light'] {");
    expect(css).toContain("[data-theme='dark'] {");
  });

  it('no longer carries the retired time-of-day blocks', () => {
    for (const gone of ['dawn', 'dusk', 'night']) {
      expect(css).not.toContain(`[data-theme='${gone}']`);
    }
    expect(css).not.toMatch(/data-theme=(dawn|dusk|night)/);
  });

  it('defines the same tokens in both themes', () => {
    // A token present in one theme and missing from the other is the classic
    // cause of a control rendering with the wrong colour after switching.
    const lightKeys = Object.keys(themes.light).sort();
    const darkKeys = Object.keys(themes.dark).sort();

    expect(lightKeys.length).toBeGreaterThan(25);
    expect(darkKeys).toEqual(lightKeys);
  });

  it('resolves every token to a literal colour, not another variable', () => {
    for (const [name, tokens] of Object.entries(themes)) {
      for (const [key, value] of Object.entries(tokens)) {
        expect(value, `${name}:${key}`).not.toMatch(/var\(/);
      }
    }
  });
});

describe('contrast in every theme', () => {
  for (const [themeName, tokens] of Object.entries(themes)) {
    describe(themeName, () => {
      for (const pair of PAIRS) {
        it(`${pair.label} meets AA`, () => {
          const bg = tokens[pair.bg];
          const fg = tokens[pair.fg];

          expect(bg, `${pair.bg} missing in ${themeName}`).toBeTruthy();
          expect(fg, `${pair.fg} missing in ${themeName}`).toBeTruthy();
          expect(bg?.startsWith('#'), `${pair.bg} is not a literal colour`).toBe(true);
          expect(fg?.startsWith('#'), `${pair.fg} is not a literal colour`).toBe(true);

          const ratio = contrast(fg ?? '#000000', bg ?? '#ffffff');
          expect(
            Math.round(ratio * 100) / 100,
            `${pair.label}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1 (needs ${AA}:1)`,
          ).toBeGreaterThanOrEqual(AA);
        });
      }
    });
  }
});

describe('interactive state pairs stay legible in both themes', () => {
  it('keeps the accent fill and its label readable', () => {
    for (const [themeName, tokens] of Object.entries(themes)) {
      const ratio = contrast(
        tokens['--ruya-accent-strong'] ?? '#000000',
        tokens['--ruya-accent-soft'] ?? '#ffffff',
      );
      expect(Math.round(ratio * 100) / 100, themeName).toBeGreaterThanOrEqual(AA);
    }
  });

  it('keeps the primary fill and its label readable in both themes', () => {
    for (const [themeName, tokens] of Object.entries(themes)) {
      const ratio = contrast(
        tokens['--ruya-primary-text'] ?? '#000000',
        tokens['--ruya-primary'] ?? '#ffffff',
      );
      expect(Math.round(ratio * 100) / 100, themeName).toBeGreaterThanOrEqual(AA);
    }
  });

  it('gives the gold accent enough contrast on both page backgrounds', () => {
    // The Interpret tab and the accent chips sit on these two surfaces.
    for (const [themeName, tokens] of Object.entries(themes)) {
      for (const bgToken of ['--ruya-background', '--ruya-surface']) {
        const ratio = contrast(
          tokens['--ruya-accent-strong'] ?? '#000000',
          tokens[bgToken] ?? '#ffffff',
        );
        expect(
          Math.round(ratio * 100) / 100,
          `${themeName} accent on ${bgToken}`,
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });
});
