// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => currentPath,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { Logo } from '@/components/brand/logo';
import { I18nProvider, useT } from '@/features/i18n/i18n-provider';
import { PRIMARY_NAV, isActivePath } from '@/features/navigation/nav-items';
import { getDictionary } from '@/lib/i18n/translate';

let currentPath = '/interpret';

afterEach(() => {
  currentPath = '/interpret';
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('lang');
});

/** Minimal consumer so the provider's locale can be asserted without a screen. */
function TranslatedLabel() {
  const t = useT();
  return <span>{t('nav.interpret')}</span>;
}

describe('primary navigation', () => {
  /**
   * RUYA has two destinations and no more. Home is retired: the input is the
   * front door, so a screen introducing it was a step between the reader and
   * the thing they came to do.
   */
  it('is exactly Interpret and Profile', () => {
    expect(PRIMARY_NAV.map((item) => item.href)).toEqual(['/interpret', '/profile']);
  });

  it('no longer contains Home', () => {
    expect(PRIMARY_NAV.map((item) => item.href)).not.toContain('/home');
    expect(PRIMARY_NAV.map((item) => item.labelKey)).not.toContain('nav.home');
  });

  it('exposes no retired destinations', () => {
    const hrefs = PRIMARY_NAV.map((item) => item.href);

    for (const retired of [
      '/home',
      '/symbols',
      '/insights',
      '/intuition',
      '/journal',
      '/search',
      '/notifications',
      '/settings',
      '/dreams',
      '/history',
    ]) {
      expect(hrefs).not.toContain(retired);
    }
  });

  it('marks the Interpret action as the primary destination', () => {
    const primary = PRIMARY_NAV.filter((item) => item.primary === true);
    expect(primary).toHaveLength(1);
    expect(primary[0]?.href).toBe('/interpret');
  });

  it('keeps a reading highlighted under Interpret', () => {
    const interpret = PRIMARY_NAV.find((item) => item.href === '/interpret');
    expect(interpret).toBeTruthy();
    expect(isActivePath('/reading/abc123', interpret!)).toBe(true);
    expect(isActivePath('/interpret', interpret!)).toBe(true);
  });

  it('keeps reading history highlighted under Profile', () => {
    // History is not a tab; it is a row on Profile, so Profile stays lit.
    const profile = PRIMARY_NAV.find((item) => item.href === '/profile');
    expect(isActivePath('/history', profile!)).toBe(true);
  });
});

describe('I18nProvider and right-to-left layout', () => {
  it('sets dir=rtl and lang=ar for Arabic', () => {
    render(
      <I18nProvider locale="ar">
        <div data-testid="child">محتوى</div>
      </I18nProvider>,
    );

    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
  });

  it('sets dir=ltr for English and French', () => {
    const { unmount } = render(
      <I18nProvider locale="en">
        <div>content</div>
      </I18nProvider>,
    );
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    unmount();

    render(
      <I18nProvider locale="fr">
        <div>contenu</div>
      </I18nProvider>,
    );
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
  });

  it('translates a component according to the provider locale', () => {
    render(
      <I18nProvider locale="fr">
        <TranslatedLabel />
      </I18nProvider>,
    );

    expect(screen.getByText(getDictionary('fr').nav.interpret)).toBeTruthy();
    expect(screen.queryByText(getDictionary('en').nav.interpret)).toBeNull();
  });

  it('renders Arabic labels without losing them', () => {
    render(
      <I18nProvider locale="ar">
        <TranslatedLabel />
      </I18nProvider>,
    );

    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(screen.getByText(getDictionary('ar').nav.interpret)).toBeTruthy();
  });
});

describe('Logo', () => {
  it('always renders the complete Latin word RUYA', () => {
    render(<Logo />);
    expect(screen.getByText('RUYA')).toBeTruthy();
  });

  it('also renders the Arabic wordmark, marked as Arabic and RTL', () => {
    // Both forms live in the DOM; a `html[lang="ar"]` rule picks which paints,
    // so the correct wordmark is on screen from the first frame.
    const { container } = render(<Logo />);
    const arabic = container.querySelector('.ruya-wordmark-arabic');

    expect(arabic).not.toBeNull();
    expect(arabic?.textContent).toContain('رؤيا');
    expect(arabic?.getAttribute('lang')).toBe('ar');
    expect(arabic?.getAttribute('dir')).toBe('rtl');
  });

  it('marks the Latin form so the stylesheet can swap them', () => {
    const { container } = render(<Logo />);
    expect(container.querySelector('.ruya-wordmark-latin')?.textContent).toContain('RUYA');
  });

  it('renders as a labelled link when given an href', () => {
    render(<Logo href="/interpret" />);
    const link = screen.getByRole('link', { name: /RUYA/i });
    expect(link.getAttribute('href')).toBe('/interpret');
  });

  it('never replaces the wordmark with a time icon', () => {
    const { container } = render(<Logo accentDot />);
    expect(container.textContent).toContain('RUYA');
    expect(container.textContent).toContain('رؤيا');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('does not apply Latin letter-spacing to the Arabic form', () => {
    const { container } = render(<Logo />);
    const arabicClasses = container.querySelector('.ruya-wordmark-arabic')?.className ?? '';
    const latinClasses = container.querySelector('.ruya-wordmark-latin')?.className ?? '';

    // Tracking would break the joins between Arabic letters.
    expect(arabicClasses).not.toMatch(/tracking-/);
    expect(latinClasses).toMatch(/tracking-/);
  });
});
