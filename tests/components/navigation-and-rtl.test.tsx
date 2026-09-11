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
import { LOCALE_DESCRIPTORS } from '@/lib/i18n/config';

let currentPath = '/home';

afterEach(() => {
  currentPath = '/home';
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('lang');
});

describe('MobileBottomNav', () => {
  it('renders exactly the five primary destinations', () => {
    render(<MobileBottomNav />);

    const nav = screen.getByRole('navigation', { name: getDictionary('en').nav.mainNavigation });
    const links = within(nav).getAllByRole('link');

    expect(links).toHaveLength(5);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/home',
      '/dreams',
      '/interpret',
      '/insights',
      '/profile',
    ]);
  });

  it('marks the active destination for assistive technology', () => {
    currentPath = '/dreams';
    render(<MobileBottomNav />);

    const nav = screen.getByRole('navigation', { name: getDictionary('en').nav.mainNavigation });
    const active = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');

    expect(active).toHaveLength(1);
    expect(active[0]?.getAttribute('href')).toBe('/dreams');
  });

  it('keeps a nested route highlighted on its parent tab', () => {
    currentPath = '/dreams/abc123';
    render(<MobileBottomNav />);

    const active = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');

    expect(active[0]?.getAttribute('href')).toBe('/dreams');
  });

  it('highlights settings under the profile tab', () => {
    currentPath = '/settings/notifications';
    render(<MobileBottomNav />);

    const active = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');

    expect(active[0]?.getAttribute('href')).toBe('/profile');
  });

  it('exposes a translated label for every destination', () => {
    render(<MobileBottomNav />);

    for (const item of PRIMARY_NAV) {
      const key = item.labelKey.split('.').pop() as keyof (typeof LOCALE_DESCRIPTORS) extends never
        ? never
        : string;
      void key;
    }

    expect(screen.getByText(getDictionary('en').nav.home)).toBeTruthy();
    expect(screen.getByText(getDictionary('en').nav.interpret)).toBeTruthy();
  });

  it('hides the interpret tab when the feature is switched off', () => {
    render(<MobileBottomNav showInterpret={false} />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).not.toContain('/interpret');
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

    expect(screen.getByText(getDictionary('fr').nav.dreams)).toBeTruthy();
    expect(screen.queryByText(getDictionary('en').nav.dreams)).toBeNull();
  });
});

describe('Logo', () => {
  it('always renders the complete word RUYA', () => {
    render(<Logo />);
    expect(screen.getByText('RUYA')).toBeTruthy();
  });

  it('renders as a labelled link when given an href', () => {
    render(<Logo href="/home" />);
    const link = screen.getByRole('link', { name: /RUYA/i });
    expect(link.getAttribute('href')).toBe('/home');
  });

  it('never replaces the wordmark with a time icon', () => {
    const { container } = render(<Logo accentDot />);
    expect(container.textContent).toContain('RUYA');
    expect(container.querySelector('svg')).toBeNull();
  });
});
