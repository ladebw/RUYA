import { vi } from 'vitest';

const session: { current: { user: { id: string; role: 'USER' | 'ADMIN' } } | null } = {
  current: null,
};

/**
 * Auth is mocked at the module boundary so authorization can be tested without
 * a live HTTP session. Everything below it — services, ownership filters,
 * database constraints — runs for real against PostgreSQL.
 */
vi.mock('@/auth', () => ({
  auth: vi.fn(async () => (session.current ? { user: session.current.user } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
  handlers: {},
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'user-agent': 'vitest' })),
  cookies: vi.fn(async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  })),
}));

export function signInAs(userId: string, role: 'USER' | 'ADMIN' = 'USER'): void {
  session.current = { user: { id: userId, role } };
}

export function signOut(): void {
  session.current = null;
}
