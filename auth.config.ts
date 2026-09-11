import type { NextAuthConfig } from 'next-auth';
import type { JWT } from 'next-auth/jwt';

/**
 * Edge-safe Auth.js configuration.
 *
 * Contains no database access and no password hashing, so it can run inside
 * middleware. The Credentials provider and the database refresh live in
 * `auth.ts` and are only imported from the Node.js runtime.
 *
 * The token/session mapping lives here — not in `auth.ts` — because middleware
 * only loads this config. Without it, `auth.user.role` would be undefined
 * inside the `authorized` callback and every `/admin` request would be
 * redirected to the sign-in page.
 */

/** Claims the session cookie carries. Nothing sensitive is stored here. */
export interface RuyaClaimSource {
  id?: string;
  role?: string;
  onboardingCompleted?: boolean;
  locale?: string;
}

export function applyUserClaims(token: JWT, user: unknown): void {
  const source = (user ?? {}) as RuyaClaimSource;
  if (source.id) token.id = source.id;
  token.role = source.role === 'ADMIN' ? 'ADMIN' : 'USER';
  token.onboardingCompleted = Boolean(source.onboardingCompleted);
  token.locale = source.locale ?? 'en';
}

export function applyTokenClaimsToSession(session: unknown, token: JWT): void {
  if (typeof session !== 'object' || session === null) return;

  const target = session as { user?: Record<string, unknown> };
  if (!target.user) return;

  target.user.id = (token.id as string) ?? '';
  target.user.role = token.role === 'ADMIN' ? 'ADMIN' : 'USER';
  target.user.onboardingCompleted = Boolean(token.onboardingCompleted);
  target.user.locale = (token.locale as string) ?? 'en';
}

export const authConfig = {
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the cookie at most once a day
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [],
  callbacks: {
    /**
     * Route protection. This is a fast redirect layer only — every server
     * component and API route re-checks identity and ownership itself.
     */
    authorized({ auth, request }) {
      const isLoggedIn = Boolean(auth?.user);
      const { pathname } = request.nextUrl;

      const isAppRoute =
        pathname.startsWith('/home') ||
        pathname.startsWith('/dreams') ||
        pathname.startsWith('/interpret') ||
        pathname.startsWith('/insights') ||
        pathname.startsWith('/symbols') ||
        pathname.startsWith('/intuition') ||
        pathname.startsWith('/journal') ||
        pathname.startsWith('/profile') ||
        pathname.startsWith('/settings') ||
        pathname.startsWith('/notifications') ||
        pathname.startsWith('/search');

      if (isAppRoute) return isLoggedIn;

      if (pathname.startsWith('/onboarding')) return isLoggedIn;

      if (pathname.startsWith('/admin')) {
        return isLoggedIn && auth?.user?.role === 'ADMIN';
      }

      return true;
    },

    jwt({ token, user }) {
      if (user) applyUserClaims(token, user);
      return token;
    },

    session({ session, token }) {
      applyTokenClaimsToSession(session, token);
      return session;
    },
  },
} satisfies NextAuthConfig;
