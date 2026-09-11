import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { z } from 'zod';

import { applyUserClaims, authConfig } from '@/auth.config';
import { prisma } from '@/db/client';
import { getServerEnv } from '@/lib/env.server';
import { checkRateLimit } from '@/services/security/rate-limit';
import { fakeVerify, verifyPassword } from '@/services/auth/password';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/**
 * Full Auth.js instance for the Node.js runtime.
 *
 * Sessions are JWTs (required by the Credentials provider) carrying only the
 * user id, role and onboarding flag. Nothing sensitive is stored in the token,
 * and the password hash never leaves the database.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(rawCredentials, request) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();
        const ip =
          request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

        // Throttle credential stuffing per e-mail and per source address.
        const limit = await checkRateLimit({
          key: `login:${email}:${ip}`,
          limit: getServerEnv().RATE_LIMIT_AUTH_ATTEMPTS_PER_15MIN,
          windowMs: 15 * 60 * 1000,
        });
        if (!limit.allowed) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            role: true,
            passwordHash: true,
            status: true,
            onboardingCompletedAt: true,
            locale: true,
            themePreference: true,
          },
        });

        if (!user) {
          await fakeVerify();
          return null;
        }

        if (user.status !== 'ACTIVE') return null;

        const valid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          onboardingCompleted: Boolean(user.onboardingCompletedAt),
          locale: user.locale,
          themePreference: user.themePreference,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      // Pure claim mapping first (shared with the edge configuration).
      if (user) applyUserClaims(token, user);

      // Keep the token fresh after onboarding or a role change without forcing
      // a re-login. This needs the database, so it lives here rather than in
      // `auth.config.ts`.
      if (trigger === 'update' && token.id) {
        const fresh = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, onboardingCompletedAt: true, locale: true },
        });
        if (fresh) {
          token.role = fresh.role;
          token.onboardingCompleted = Boolean(fresh.onboardingCompletedAt);
          token.locale = fresh.locale;
        }
      }

      if (session && typeof session === 'object' && 'locale' in session) {
        token.locale = (session as { locale?: string }).locale ?? token.locale;
      }

      return token;
    },
  },
});
