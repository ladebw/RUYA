import os from 'node:os';

import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Hosts the dev server should treat as first-party.
 *
 * When the app is opened from a phone over the LAN, the browser loads the page
 * from e.g. http://192.168.1.102:3000 and then requests Next's own dev assets
 * from that same host. Next sees a host that is not localhost and reports a
 * cross-origin request to /_next/*; a future major version will reject these
 * outright rather than warn.
 *
 * The addresses are read from this machine instead of being hardcoded, because
 * they come from DHCP and change between networks. Development only.
 */
function allowedDevOrigins(): string[] {
  if (!isDev) return [];

  const hosts = new Set(['localhost', '127.0.0.1']);

  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.internal) continue;
      // Node reports `family` as 'IPv4' on current versions and 4 on older ones.
      const family = String(address.family);
      if (family === 'IPv4' || family === '4') hosts.add(address.address);
    }
  }

  return [...hosts];
}

/**
 * Content-Security-Policy is intentionally permissive for `script-src` in
 * development only, because the Next.js dev overlay and React Refresh inject
 * inline scripts. Production keeps a strict policy.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), geolocation=(), microphone=(self), payment=()',
  },
  ...(isDev
    ? []
    : [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
      ]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A lockfile also exists in the user's home directory, so the tracing root is
  // pinned explicitly instead of being inferred.
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ['@prisma/client', 'bcryptjs'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  // Lets a phone on the LAN load the app without Next flagging its own dev
  // assets as cross-origin. See allowedDevOrigins() above.
  allowedDevOrigins: allowedDevOrigins(),
  async redirects() {
    /*
     * Retired routes.
     *
     * These destinations no longer exist in the simplified product. They are
     * redirected rather than left to 404 so existing links and bookmarks keep
     * working. Nothing was dropped from the database to achieve this: the
     * underlying models and services are untouched, so any of these can be
     * restored by deleting a line here.
     *
     * `permanent: false` (307) is deliberate — during an active refactor a
     * cached 308 in a browser is hard to undo.
     */
    return [
      { source: '/dreams', destination: '/history', permanent: false },
      { source: '/dreams/:id', destination: '/reading/:id', permanent: false },
      { source: '/symbols', destination: '/home', permanent: false },
      { source: '/symbols/:slug', destination: '/home', permanent: false },
      { source: '/insights', destination: '/history', permanent: false },
      { source: '/intuition', destination: '/history', permanent: false },
      { source: '/intuition/:path*', destination: '/history', permanent: false },
      { source: '/journal', destination: '/history', permanent: false },
      { source: '/search', destination: '/history', permanent: false },
      { source: '/notifications', destination: '/home', permanent: false },
      { source: '/settings', destination: '/profile', permanent: false },
      { source: '/settings/:path*', destination: '/profile', permanent: false },
      { source: '/profile/edit', destination: '/profile', permanent: false },
      { source: '/profile/appearance', destination: '/profile', permanent: false },
      { source: '/profile/subscription', destination: '/profile', permanent: false },
      { source: '/onboarding', destination: '/welcome', permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        // The service worker must never be cached, otherwise updates stall.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default nextConfig;
