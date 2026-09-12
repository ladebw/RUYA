import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader } from 'next/font/google';
import localFont from 'next/font/local';

import { Atmosphere } from '@/components/theme/atmosphere';
import { ThemeBootstrapScript } from '@/components/theme/theme-bootstrap-script';
import { ThemeProviderRoot } from '@/features/theme/theme-provider-root';
import { OfflineBanner } from '@/features/pwa/offline-banner';
import { ServiceWorkerRegistrar } from '@/features/pwa/service-worker-registrar';
import { ToastProvider } from '@/components/ui/toast';
import { clientEnv } from '@/lib/env';
import { MANIFEST_THEME_COLOR } from '@/lib/theme';

import './globals.css';

const sans = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-ruya-sans',
  display: 'swap',
  adjustFontFallback: true,
});

const serif = Newsreader({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-ruya-serif',
  display: 'swap',
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
});

/**
 * The Arabic wordmark face.
 *
 * Rakkas is a display Naskh used only for the RUYA wordmark when the interface
 * is Arabic. It is not applied to body or heading text — a display face at
 * paragraph sizes is hard to read — so this has no effect on Latin locales and
 * does not change the sans/serif pairing anywhere else.
 */
const arabicDisplay = localFont({
  src: '../public/fonts/Rakkas-Regular.ttf',
  variable: '--font-ruya-arabic',
  display: 'swap',
  weight: '400',
  fallback: ['Noto Naskh Arabic', 'Segoe UI', 'serif'],
});

export const metadata: Metadata = {
  metadataBase: new URL(clientEnv.appUrl),
  title: {
    default: 'RUYA — Bring RUYA what is on your mind',
    template: '%s · RUYA',
  },
  description:
    
    'A dream, a sign, a symbol, a number, a question you cannot shake. RUYA reads it against a library of old references and answers with its sources shown.',
  applicationName: 'RUYA',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'RUYA',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: ['/icons/favicon-32.png'],
  },
  formatDetection: { telephone: false, address: false, email: false },
  openGraph: {
    type: 'website',
    siteName: 'RUYA',
    title: 'RUYA — Bring RUYA what is on your mind',
    description:
      
      'Readings drawn from old references, with the sources shown. Bring a dream, a sign, a symbol, a number or a question.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RUYA — Bring RUYA what is on your mind',
    description:
      
      'Readings drawn from old references, with the sources shown. Bring a dream, a sign, a symbol, a number or a question.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: MANIFEST_THEME_COLOR,
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-theme="light"
      data-theme-preference="light"
      // The inline bootstrap script sets theme/lang/dir before paint.
      suppressHydrationWarning
      className={`${sans.variable} ${serif.variable} ${arabicDisplay.variable}`}
    >
      <head>
        <ThemeBootstrapScript />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <Atmosphere />
        <ThemeProviderRoot>
          <ToastProvider>
            <OfflineBanner />
            {children}
          </ToastProvider>
        </ThemeProviderRoot>
        <ServiceWorkerRegistrar />
        <span id="ruya-portal-root" />
      </body>
    </html>
  );
}
