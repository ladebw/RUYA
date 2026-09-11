/**
 * Shared shape for server-action form results.
 *
 * Kept out of the `'use server'` modules on purpose: Next.js requires every
 * export of a `'use server'` file to be an async function, and this constant is
 * consumed directly by client components as the initial `useActionState` value.
 */
export interface FormState {
  ok: boolean;
  /** Translation key for the top-level error, if any. */
  error?: string;
  /** Field name → translation key. */
  fieldErrors?: Record<string, string>;
  /** Arbitrary payload a form may need on success. */
  data?: Record<string, string>;
}

export const EMPTY_FORM_STATE: FormState = { ok: false };
