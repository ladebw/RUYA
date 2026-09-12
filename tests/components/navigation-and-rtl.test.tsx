// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => currentPath,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { Logo } from '@/components/brand/logo';
import { PRIMARY_NAV } from '@/features/navigation/nav-items';
import { getDictionary } from '@/lib/i18n/translate';

let currentPath = '/home';

afterEach(() => {
  currentPath = '/home';
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('lang');
});

function navLinks(): HTMLElement[] {
  const nav = screen.getByRole('navigation', { name: getDictionary('en').nav.mainNavigation });
  return within(nav).getAllByRole('link') as HTMLElement[];
}

function activeLinks(): HTMLElement[] {
  return screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page') as HTMLElement[];
}

describe('MobileBottomNav', () => {
  /**
   * The simplified product has exactly three destinations. Symbols, insights,
   * journal, intuition, search and notifications are no longer places you go —
   * what was worth keeping from them now lives inside a reading.
   */
  it('renders exactly Home, Interpret and Profile', () => {
    render(<MobileBottomNav />);

    expect(navLinks().map((link) => link.getAttribute('href'))).toEqual([
      '/home',
      '/interpret',
      '/profile',
    ]);
  });

  it('exposes no retired destinations', () => {
    render(<MobileBottomNav />);
    const hrefs = navLinks().map((link) => link.getAttribute('href'));

    for (const retired of [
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

  it('marks the active destination for assistive technology', () => {
    currentPath = '/profile';
    render(<MobileBottomNav />);

    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0]?.getAttribute('href')).toBe('/profile');
  });

  it('keeps a reading highlighted under Interpret', () => {
    currentPath = '/reading/abc123';
    render(<MobileBottomNav />);

    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0]?.getAttribute('href')).toBe('/interpret');
  });

  it('keeps reading history highlighted under Profile', () => {
    // History is no longer a tab; it is a row on Profile, so Profile stays lit.
    currentPath = '/history';
    render(<MobileBottomNav />);
    expect(activeLinks()[0]?.getAttribute('href')).toBe('/profile');
  });

  it('marks the Interpret action as the primary destination', () => {
    render(<MobileBottomNav />);

    const primary = PRIMARY_NAV.filter((item) => item.primary === true);
    expect(primary).toHaveLength(1);
    expect(primary[0]?.href).toBe('/interpret');

    // And it is rendered in the gold accent, not the neutral text colour.
    const interpretLink = navLinks().find(
      (link) => link.getAttribute('href') === '/interpret',
    );
    expect(interpretLink?.className).toContain('text-accent-strong');
  });

  it('renders a translated label for every destination', () => {
    render(<MobileBottomNav />);

    expect(screen.getByText(getDictionary('en').nav.home)).toBeTruthy();
    expect(screen.getByText(getDictionary('en').nav.interpret)).toBeTruthy();
    expect(screen.getByText(getDictionary('en').nav.profile)).toBeTruthy();
  });

  it('keeps every navigation item reachable by its declared route', () => {
    // Guards against PRIMARY_NAV drifting away from what is actually rendered.
    expect(PRIMARY_NAV.map((item) => item.href)).toEqual(['/home', '/interpret', '/profile']);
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

  it('translates a nested component according to the provider locale', () => {
    render(
      <I18nProvider locale="fr">
        <MobileBottomNav />
      </I18nProvider>,
    );

    expect(screen.getByText(getDictionary('fr').nav.interpret)).toBeTruthy();
    expect(screen.queryByText(getDictionary('en').nav.interpret)).toBeNull();
  });

  it('renders Arabic navigation right-to-left without losing the labels', () => {
    render(
      <I18nProvider locale="ar">
        <MobileBottomNav />
      </I18nProvider>,
    );

    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(screen.getByText(getDictionary('ar').nav.home)).toBeTruthy();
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
    render(<Logo href="/home" />);
    const link = screen.getByRole('link', { name: /RUYA/i });
    expect(link.getAttribute('href')).toBe('/home');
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
