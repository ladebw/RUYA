import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `services/auth/session.ts` imports the Auth.js instance, which pulls in the
 * Next.js server runtime. Mocking it at the module boundary keeps the auth
 * services testable without booting Next.
 */
vi.mock('@/auth', () => ({
  auth: vi.fn(async () => null),
  signIn: vi.fn(),
  signOut: vi.fn(),
  handlers: {},
}));

import { createTestUser, disconnect, prisma, resetDatabase } from '../helpers/db';
import {
  authenticateWithPassword,
  changePassword,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '@/services/auth/service';
import { hashPassword, validatePasswordStrength, verifyPassword } from '@/services/auth/password';
import { consumeAuthToken, issueAuthToken } from '@/services/auth/tokens';
import { SAFE_USER_SELECT } from '@/services/auth/session';
import { registerSchema, loginSchema } from '@/lib/validation/schemas';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});

describe('password hashing', () => {
  it('never stores the plaintext password', async () => {
    const hash = await hashPassword('correct-horse-1');
    expect(hash).not.toBe('correct-horse-1');
    expect(hash.startsWith('$2')).toBe(true);
  });

  it('verifies the correct password and rejects the wrong one', async () => {
    const hash = await hashPassword('correct-horse-1');
    expect(await verifyPassword('correct-horse-1', hash)).toBe(true);
    expect(await verifyPassword('wrong-password-1', hash)).toBe(false);
  });

  it('handles a missing hash without throwing', async () => {
    expect(await verifyPassword('anything', null)).toBe(false);
  });

  it('enforces the documented password policy', () => {
    expect(validatePasswordStrength('short1').ok).toBe(false);
    expect(validatePasswordStrength('alllettersnodigits').ok).toBe(false);
    expect(validatePasswordStrength('12345678').ok).toBe(false);
    expect(validatePasswordStrength('dream-journal-7').ok).toBe(true);
  });
});

describe('registration', () => {
  it('creates the account and stores only a hash', async () => {
    const result = await registerUser({
      name: 'Amira',
      email: 'Amira@Example.com',
      password: 'dream-journal-7',
    });

    expect(result.ok).toBe(true);

    const user = await prisma.user.findUnique({
      where: { email: 'amira@example.com' },
      select: { id: true, passwordHash: true, name: true },
    });

    expect(user).not.toBeNull();
    expect(user?.passwordHash).toBeTruthy();
    expect(user?.passwordHash).not.toContain('dream-journal-7');
    expect(await verifyPassword('dream-journal-7', user?.passwordHash ?? null)).toBe(true);
  });

  it('provisions notification preferences and a FREE subscription', async () => {
    const result = await registerUser({
      name: 'Jonas',
      email: 'jonas@example.com',
      password: 'dream-journal-7',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [preferences, subscription] = await Promise.all([
      prisma.notificationPreference.findUnique({ where: { userId: result.data.userId } }),
      prisma.subscription.findUnique({ where: { userId: result.data.userId } }),
    ]);

    expect(preferences).not.toBeNull();
    expect(subscription?.tier).toBe('FREE');
  });

  it('rejects a duplicate email regardless of casing', async () => {
    await registerUser({ name: 'A', email: 'dup@example.com', password: 'dream-journal-7' });
    const second = await registerUser({
      name: 'B',
      email: 'DUP@example.com',
      password: 'dream-journal-7',
    });

    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toBe('emailTaken');
  });

  it('refuses to register when an administrator has disabled it', async () => {
    await prisma.appSetting.create({
      data: { key: 'registrationEnabled', value: false },
    });

    const result = await registerUser({
      name: 'Blocked',
      email: 'blocked@example.com',
      password: 'dream-journal-7',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('registrationDisabled');
  });
});

describe('the safe user projection', () => {
  it('never selects the password hash', () => {
    expect(Object.keys(SAFE_USER_SELECT)).not.toContain('passwordHash');
  });

  it('returns no hash when reading through the projection', async () => {
    await createTestUser({ email: 'safe@example.com' });
    const user = await prisma.user.findUnique({
      where: { email: 'safe@example.com' },
      select: SAFE_USER_SELECT,
    });

    expect(user).not.toBeNull();
    expect(JSON.stringify(user)).not.toContain('$2b$');
    expect('passwordHash' in (user as object)).toBe(false);
  });
});

describe('password authentication', () => {
  it('accepts valid credentials', async () => {
    await createTestUser({ email: 'login@example.com', password: 'dream-journal-7' });
    const result = await authenticateWithPassword('login@example.com', 'dream-journal-7');
    expect(result.ok).toBe(true);
  });

  it('rejects an invalid password', async () => {
    await createTestUser({ email: 'login2@example.com', password: 'dream-journal-7' });
    const result = await authenticateWithPassword('login2@example.com', 'not-the-password-1');
    expect(result.ok).toBe(false);
  });

  it('rejects a suspended account', async () => {
    const user = await createTestUser({ email: 'suspended@example.com', password: 'dream-journal-7' });
    await prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });

    const result = await authenticateWithPassword('suspended@example.com', 'dream-journal-7');
    expect(result.ok).toBe(false);
  });

  it('rejects an unknown email without revealing that it is unknown', async () => {
    const result = await authenticateWithPassword('nobody@example.com', 'whatever-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('invalidCredentials');
  });
});

describe('password reset', () => {
  it('stores only a hashed token', async () => {
    const user = await createTestUser({ email: 'reset@example.com' });

    await requestPasswordReset('reset@example.com');

    const tokens = await prisma.authToken.findMany({ where: { userId: user.id } });
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      expect(token.tokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(token.usedAt).toBeNull();
    }
  });

  it('silently succeeds for an unknown email (no account enumeration)', async () => {
    await expect(requestPasswordReset('ghost@example.com')).resolves.toBeUndefined();
    expect(await prisma.authToken.count()).toBe(0);
  });

  it('issues a token, consumes it once and sets the new password', async () => {
    const user = await createTestUser({ email: 'reset2@example.com', password: 'old-password-1' });
    const issued = await issueAuthToken(user.id, 'PASSWORD_RESET');

    const result = await resetPassword(issued.token, 'new-password-2');
    expect(result.ok).toBe(true);

    expect(await authenticateWithPassword('reset2@example.com', 'new-password-2')).toMatchObject({
      ok: true,
    });
    expect(await authenticateWithPassword('reset2@example.com', 'old-password-1')).toMatchObject({
      ok: false,
    });
  });

  it('refuses to reuse a token', async () => {
    const user = await createTestUser({ email: 'reset3@example.com' });
    const issued = await issueAuthToken(user.id, 'PASSWORD_RESET');

    await resetPassword(issued.token, 'new-password-2');
    const second = await resetPassword(issued.token, 'another-password-3');

    expect(second.ok).toBe(false);
  });

  it('refuses an expired token', async () => {
    const user = await createTestUser({ email: 'reset4@example.com' });
    const issued = await issueAuthToken(user.id, 'PASSWORD_RESET');

    await prisma.authToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const result = await resetPassword(issued.token, 'new-password-2');
    expect(result.ok).toBe(false);
  });

  it('refuses a token used for a different purpose', async () => {
    const user = await createTestUser({ email: 'reset5@example.com' });
    const issued = await issueAuthToken(user.id, 'EMAIL_VERIFICATION');

    const consumed = await consumeAuthToken(issued.token, 'PASSWORD_RESET');
    expect(consumed).toBeNull();
  });

  it('invalidates outstanding tokens when a new one is issued', async () => {
    const user = await createTestUser({ email: 'reset6@example.com' });
    const first = await issueAuthToken(user.id, 'PASSWORD_RESET');
    await issueAuthToken(user.id, 'PASSWORD_RESET');

    const consumed = await consumeAuthToken(first.token, 'PASSWORD_RESET');
    expect(consumed).toBeNull();
  });
});

describe('change password', () => {
  it('requires the current password', async () => {
    const user = await createTestUser({ email: 'change@example.com', password: 'old-password-1' });

    expect(await changePassword(user.id, 'wrong-password-9', 'new-password-2')).toMatchObject({
      ok: false,
    });
    expect(await changePassword(user.id, 'old-password-1', 'new-password-2')).toMatchObject({
      ok: true,
    });
  });
});

describe('validation schemas', () => {
  it('rejects a weak password at the schema level', () => {
    expect(
      registerSchema.safeParse({
        name: 'A',
        email: 'a@example.com',
        password: 'weak',
        confirmPassword: 'weak',
        acceptTerms: true,
      }).success,
    ).toBe(false);
  });

  it('rejects mismatched passwords', () => {
    const result = registerSchema.safeParse({
      name: 'Amira',
      email: 'a@example.com',
      password: 'dream-journal-7',
      confirmPassword: 'different-1',
      acceptTerms: true,
    });
    expect(result.success).toBe(false);
  });

  it('requires the terms checkbox', () => {
    const result = registerSchema.safeParse({
      name: 'Amira',
      email: 'a@example.com',
      password: 'dream-journal-7',
      confirmPassword: 'dream-journal-7',
    });
    expect(result.success).toBe(false);
  });

  it('lower-cases and trims the email', () => {
    const result = loginSchema.safeParse({ email: '  MiXeD@Example.COM  ', password: 'x' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('mixed@example.com');
  });
});
