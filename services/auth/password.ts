import bcrypt from 'bcryptjs';

/**
 * Password hashing.
 *
 * bcrypt with a work factor of 12. `bcryptjs` is used rather than a native
 * binding so the app deploys without a compiler toolchain; the hash format is
 * standard `$2b$` and portable to `bcrypt`/`argon2` later.
 */
const BCRYPT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  if (!hash) return false;
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

/**
 * Password policy: at least 8 characters with a letter and a number.
 * Deliberately simple and explainable in the UI.
 */
export function validatePasswordStrength(password: string): { ok: true } | { ok: false; reason: string } {
  if (password.length < 8) return { ok: false, reason: 'weakPassword' };
  if (!/[A-Za-z\u0600-\u06ff]/u.test(password)) return { ok: false, reason: 'weakPassword' };
  if (!/\d/u.test(password)) return { ok: false, reason: 'weakPassword' };
  if (password.length > 200) return { ok: false, reason: 'weakPassword' };
  return { ok: true };
}

/**
 * Constant-time-ish guard used when an email does not exist, so a failed login
 * takes a similar amount of time whether or not the account is real.
 */
export async function fakeVerify(): Promise<void> {
  await bcrypt.compare(
    'ruya-timing-equaliser',
    '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5Y9pXwJ0m8lQ0N7bJ5rF1cQ7w6K8o8u',
  );
}
