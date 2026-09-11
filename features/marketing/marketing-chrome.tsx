'use client';

import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

export interface MarketingHeaderProps {
  signedIn: boolean;
}

export function MarketingHeader({ signedIn }: MarketingHeaderProps) {
  const t = useT();
  const [open, setOpen] = useState(false);

  const links = [
    { href: '/symbols', label: t('nav.symbols') },
    { href: '/about', label: t('legal.aboutTitle') },
    { href: '/privacy', label: t('legal.privacyTitle') },
    { href: '/help', label: t('legal.helpTitle') },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-chrome backdrop-blur-md">
      <div className="ruya-safe-top">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo href="/" size="sm" />

          <nav aria-label={t('nav.mainNavigation')} className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-ruya-sm px-3 py-2 text-small text-muted transition-colors hover:bg-surface-sunken hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {signedIn ? (
              <Button asChild size="sm">
                <Link href="/home">{t('nav.home')}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">{t('auth.signIn')}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">{t('auth.createAccount')}</Link>
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
            className="flex size-10 items-center justify-center rounded-ruya border border-border text-foreground transition-colors hover:bg-surface-sunken md:hidden"
          >
            {open ? <X className="size-4.5" /> : <Menu className="size-4.5" />}
          </button>
        </div>

        <div
          className={cn(
            'overflow-hidden border-t border-border bg-surface transition-[max-height,opacity] duration-300 ease-ruya-soft md:hidden',
            open ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0',
          )}
        >
          <nav className="flex flex-col p-3" aria-label={t('nav.mainNavigation')}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-ruya px-3 py-3 text-body text-foreground transition-colors hover:bg-surface-sunken"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              {signedIn ? (
                <Button asChild block>
                  <Link href="/home">{t('nav.home')}</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="secondary" block>
                    <Link href="/login">{t('auth.signIn')}</Link>
                  </Button>
                  <Button asChild block>
                    <Link href="/register">{t('auth.createAccount')}</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  const t = useT();

  return (
    <footer className="mt-20 border-t border-border bg-surface/60">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <Logo size="sm" />
            <p className="mt-4 text-small text-muted">{t('brand.shortPitch')}</p>
          </div>

          <nav aria-label={t('nav.mainNavigation')} className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-1">
            {[
              { href: '/about', label: t('landing.footerAbout') },
              { href: '/privacy', label: t('landing.footerPrivacy') },
              { href: '/terms', label: t('landing.footerTerms') },
              { href: '/help', label: t('landing.footerHelp') },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-small text-muted transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <p className="mt-10 border-t border-border pt-6 text-small text-subtle">
          {t('landing.footerRights')}
        </p>
      </div>
    </footer>
  );
}
