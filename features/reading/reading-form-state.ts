import type { FormState } from '@/features/auth/form-state';

/**
 * Shared shape for reading server-action results.
 *
 * Kept out of `'use server'` modules on purpose: Next.js requires every export
 * of a `'use server'` file to be an async function, and the initial state below
 * is a plain object consumed directly by a client component as the
 * `useActionState` seed. Exporting it from `actions.ts` made every reading
 * submission fail at runtime with "A 'use server' file can only export async
 * functions, found object".
 *
 * The same mistake was made and fixed once before in `features/auth`.
 */
export interface ReadingFormState extends FormState {
  /** Present when the reading was saved but generation could not run. */
  readingId?: string;
  failure?: string;
}

export const EMPTY_READING_STATE: ReadingFormState = { ok: false };
