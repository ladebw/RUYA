import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader } from 'next/font/google';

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

export const metadata: Metadata = {
  metadataBase: new URL(clientEnv.appUrl),
  title: {
    default: 'RUYA — Understand what your dreams are telling you',
    template: '%s · RUYA',
  },
  description:
    'RUYA is a private dream journal and interpretation workspace. Record your dreams, discover recurring symbols, and explore meanings across psychological, classical and cultural traditions.',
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
    title: 'RUYA — Understand what your dreams are telling you',
    description:
      'A private dream journal with structured, reference-grounded interpretation.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RUYA — Understand what your dreams are telling you',
    description:
      'A private dream journal with structured, reference-grounded interpretation.',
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
      data-theme="day"
      data-theme-preference="automatic"
      // The inline bootstrap script sets theme/lang/dir before paint.
      suppressHydrationWarning
      className={`${sans.variable} ${serif.variable}`}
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
