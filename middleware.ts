import NextAuth from 'next-auth';

import { authConfig } from '@/auth.config';

/**
 * Route protection runs on the edge with the database-free configuration, so
 * the JWT session cookie is validated without touching Prisma or bcrypt.
 *
 * Every server component and API route still re-checks identity and ownership
 * — middleware is a fast redirect layer, never the only guard.
 */
export const { auth: middleware } = NextAuth(authConfig);

export default middleware;

export const config = {
  matcher: [
    /*
     * Run on everything except static assets, the service worker, the manifest
     * and the auth endpoints.
     */
    '/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|offline).*)',
  ],
};
