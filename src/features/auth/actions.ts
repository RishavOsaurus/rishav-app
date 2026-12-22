import { getSupabase } from '@/lib/supabase';

import { signInErrorMessage } from './auth-errors';
import type { SignInData } from './sign-in-schema';

export type SignInResult = { ok: true } | { ok: false; message: string };

/** Email + password only. There is deliberately no sign-up anywhere in the app. */
export async function signIn({ email, password }: SignInData): Promise<SignInResult> {
  try {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    return error ? { ok: false, message: signInErrorMessage(error) } : { ok: true };
  } catch (error) {
    return { ok: false, message: signInErrorMessage(error) };
  }
}

/**
 * Signs out on this phone only (`local`), which works offline too: the saved
 * session is removed from secure storage either way.
 */
export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut({ scope: 'local' });
}
