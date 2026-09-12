import { describe, expect, it } from 'vitest';

import { badgeVariants } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cn, RUYA_FONT_SIZES } from '@/lib/utils';

/**
 * Class-merge invariants.
 *
 * `cn()` merges Tailwind classes and drops the loser of any conflict. A custom
 * font size (`text-body`) and a text colour (`text-primary-foreground`) are
 * DIFFERENT things, but a stock tailwind-merge cannot tell them apart — it puts
 * both in the text-colour group, keeps the later one, and silently removes the
 * colour.
 *
 * That is exactly how every primary button ended up with an invisible label in
 * Light mode: `bg-primary` survived, `text-primary-foreground` did not, and the
 * text inherited near-black on top of a near-black button.
 *
 * These tests assert the final, merged class string — not the source — because
 * that is the only place the loss is visible.
 */

const BUTTON_VARIANTS = [
  { variant: 'primary', colour: 'text-primary-foreground' },
  { variant: 'secondary', colour: 'text-foreground' },
  { variant: 'outline', colour: 'text-foreground' },
  { variant: 'ghost', colour: 'text-muted' },
  { variant: 'accent', colour: 'text-accent-strong' },
  { variant: 'danger', colour: 'text-danger-foreground' },
  { variant: 'dangerOutline', colour: 'text-danger-strong' },
  { variant: 'link', colour: 'text-accent-strong' },
] as const;

const BUTTON_SIZES = ['sm', 'md', 'lg', 'xl', 'icon', 'iconSm', 'iconLg'] as const;

describe('button class merging', () => {
  for (const { variant, colour } of BUTTON_VARIANTS) {
    it(`keeps the label colour on the ${variant} variant at every size`, () => {
      for (const size of BUTTON_SIZES) {
        const merged = cn(buttonVariants({ variant, size }));
        expect(merged, `${variant}/${size} lost ${colour}`).toContain(colour);
      }
    });
  }

  it('keeps the font size too — the colour must not win at its expense', () => {
    for (const size of ['sm', 'md', 'lg', 'xl'] as const) {
      const merged = cn(buttonVariants({ variant: 'primary', size }));
      expect(merged, `${size} lost its font size`).toMatch(/text-(small|body|subheading)/);
    }
  });

  it('never emits two competing text colours', () => {
    const allColours: string[] = BUTTON_VARIANTS.map((v) => v.colour);

    for (const { variant } of BUTTON_VARIANTS) {
      const merged = cn(buttonVariants({ variant, size: 'md' }));
      // Compare whole tokens, not substrings, so `text-foreground` is not
      // confused with `text-primary-foreground`.
      const found = merged.split(/\s+/).filter((token) => allColours.includes(token));
      expect(found.length, `${variant} has competing colours: ${found.join(', ')}`).toBeLessThanOrEqual(1);
    }
  });

  it('keeps a caller-supplied override authoritative', () => {
    const merged = cn(buttonVariants({ variant: 'primary', size: 'md' }), 'text-danger-foreground');
    expect(merged).toContain('text-danger-foreground');
    expect(merged).not.toContain('text-primary-foreground');
  });
});

describe('custom font sizes are treated as sizes, not colours', () => {
  it('lists every scale step defined in @theme', () => {
    // Mirrors the `--text-*` entries in app/globals.css.
    expect([...RUYA_FONT_SIZES]).toEqual([
      'display',
      'title',
      'heading',
      'subheading',
      'body',
      'small',
      'micro',
    ]);
  });

  for (const size of RUYA_FONT_SIZES) {
    it(`does not let text-${size} displace a text colour`, () => {
      const merged = cn(`text-${size}`, 'text-primary-foreground');
      expect(merged).toContain(`text-${size}`);
      expect(merged).toContain('text-primary-foreground');
    });
  }

  it('still resolves genuine colour conflicts', () => {
    expect(cn('text-foreground', 'text-muted')).toBe('text-muted');
    expect(cn('text-primary-foreground', 'text-danger-foreground')).toBe(
      'text-danger-foreground',
    );
  });

  it('still resolves genuine size conflicts', () => {
    expect(cn('text-body', 'text-small')).toBe('text-small');
  });
});

describe('chip and badge keep their colours', () => {
  it('keeps every badge variant colour at every badge size', () => {
    // Badge sizes md and lg use the custom `text-small` scale, so they hit the
    // same merge hazard as buttons.
    const variants = [
      { variant: 'default', colour: 'text-muted' },
      { variant: 'accent', colour: 'text-accent-strong' },
      { variant: 'outline', colour: 'text-muted' },
      { variant: 'success', colour: 'text-success' },
      { variant: 'warning', colour: 'text-warning' },
      { variant: 'danger', colour: 'text-danger-strong' },
      { variant: 'solid', colour: 'text-primary-foreground' },
    ] as const;

    for (const { variant, colour } of variants) {
      for (const size of ['sm', 'md', 'lg'] as const) {
        const merged = cn(badgeVariants({ variant, size }));
        expect(merged, `badge ${variant}/${size} lost ${colour}`).toContain(colour);
      }
    }
  });

  it('keeps the chip colour for every tone', () => {
    // Mirrors the composition inside the Chip component.
    const chip = (tone: 'default' | 'accent' | 'muted') =>
      cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-small font-medium',
        'transition-all duration-200 ease-ruya-soft',
        false,
        tone === 'accent'
          ? 'border-accent/35 bg-accent-soft text-accent-strong hover:border-accent/60'
          : tone === 'muted'
            ? 'border-border bg-surface-sunken text-muted hover:text-foreground'
            : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-sunken',
      );

    expect(chip('default')).toContain('text-foreground');
    expect(chip('accent')).toContain('text-accent-strong');
    expect(chip('muted')).toContain('text-muted');

    for (const tone of ['default', 'accent', 'muted'] as const) {
      expect(chip(tone), `${tone} chip lost its font size`).toContain('text-small');
    }
  });

  it('keeps the active chip colour, which is the most load-bearing one', () => {
    const merged = cn(
      'inline-flex h-9 text-small font-medium',
      'border-primary bg-primary text-primary-foreground shadow-ruya-xs',
    );
    expect(merged).toContain('text-primary-foreground');
    expect(merged).toContain('bg-primary');
    expect(merged).toContain('text-small');
  });
});

describe('a merged button class string is self-consistent', () => {
  it('always pairs a solid background with an explicit label colour', () => {
    const SOLID = ['primary', 'danger', 'accent'] as const;

    for (const variant of SOLID) {
      const merged = cn(buttonVariants({ variant, size: 'md' }));
      expect(merged, `${variant} has a background but no explicit colour`).toMatch(
        /text-(primary-foreground|danger-foreground|accent-strong)/,
      );
    }
  });

  it('gives the destructive confirm button a readable foreground class', () => {
    // The delete-account dialog uses variant="danger".
    const merged = cn(buttonVariants({ variant: 'danger', size: 'md' }));
    expect(merged).toContain('bg-danger');
    expect(merged).toContain('text-danger-foreground');
  });
});
