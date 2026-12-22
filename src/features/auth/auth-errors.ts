import { isAuthApiError, isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';

/**
 * Turns any sign-in failure into one plain sentence for the owner. Never
 * includes raw server text, tokens or the email/password.
 */
export function signInErrorMessage(error: unknown): string {
  if (isOffline(error)) {
    return 'No internet connection. Check your connection and try again.';
  }
  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return "That email and password don't match.";
      case 'email_not_confirmed':
        return "This account isn't confirmed yet. Confirm it in the Supabase dashboard (Authentication → Users).";
      case 'over_request_rate_limit':
        return 'Too many attempts. Wait a minute, then try again.';
      case 'user_banned':
        return 'This account is blocked. Check it in the Supabase dashboard.';
    }
    if (isAuthApiError(error) && error.status === 400)
      return "That email and password don't match.";
  }
  return "Couldn't sign in right now. Try again in a moment.";
}

function isOffline(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) return true;
  // React Native's fetch rejects with TypeError('Network request failed') when offline.
  return error instanceof TypeError && /network request failed/i.test(error.message);
}
