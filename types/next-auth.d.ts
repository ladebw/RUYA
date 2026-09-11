import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: 'USER' | 'ADMIN';
      onboardingCompleted: boolean;
      locale: string;
    } & DefaultSession['user'];
  }

  interface User {
    role?: 'USER' | 'ADMIN';
    onboardingCompleted?: boolean;
    locale?: string;
    themePreference?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: 'USER' | 'ADMIN';
    onboardingCompleted?: boolean;
    locale?: string;
  }
}
