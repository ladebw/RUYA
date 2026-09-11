/* RUYA service worker.
 *
 * Deliberately conservative. RUYA's interpretation runs in the cloud, so the
 * worker never pretends an interpretation is available offline: it caches the
 * static shell, serves a dedicated offline page for navigation failures, and
 * leaves every account-specific request on the network so no private data is
 * ever written to a shared cache.
 */

const VERSION = 'ruya-v1';
const STATIC_CACHE = `${VERSION}-static`;

/** Public, non-personal assets that are safe to cache and reuse. */
const PRECACHE_URLS = [
  '/offline',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-192.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-32.png',
  '/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // Individual failures must not abort the whole install.
      await Promise.all(
        PRECACHE_URLS.map((url) => cache.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/** Never cache these — they carry private data or must always be fresh. */
function isPrivateOrDynamic(url) {
  return (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/dreams') ||
    url.pathname.startsWith('/insights') ||
    url.pathname.startsWith('/profile') ||
    url.pathname.startsWith('/settings') ||
    url.pathname.startsWith('/notifications') ||
    url.pathname.startsWith('/interpret') ||
    url.pathname.startsWith('/onboarding')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivateOrDynamic(url)) return;

  // Static build assets: cache-first, they are content-hashed.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch (error) {
          if (cached) return cached;
          throw error;
        }
      })(),
    );
    return;
  }

  // Navigations: network-first, falling back to the offline shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch (error) {
          const cache = await caches.open(STATIC_CACHE);
          const offline = await cache.match('/offline');
          if (offline) return offline;
          throw error;
        }
      })(),
    );
  }
});

/** Web Push. Payloads contain only a title, body and link — never dream text. */
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = { title: 'RUYA', body: 'You have a new notification.', href: '/notifications' };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-32.png',
      data: { href: payload.href },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const href = (event.notification.data && event.notification.data.href) || '/notifications';

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) await client.navigate(href);
          return;
        }
      }
      await self.clients.openWindow(href);
    })(),
  );
});
