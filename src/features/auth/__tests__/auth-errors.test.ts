import { AuthApiError, AuthRetryableFetchError, AuthUnknownError } from '@supabase/supabase-js';

import { signInErrorMessage } from '../auth-errors';

describe('signInErrorMessage', () => {
  it.each([
    [
      'wrong email or password',
      new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
      /don't match/,
    ],
    [
      'an old server without error codes',
      new AuthApiError('Invalid login credentials', 400, undefined),
      /don't match/,
    ],
    [
      'an unconfirmed account',
      new AuthApiError('Email not confirmed', 400, 'email_not_confirmed'),
      /isn't confirmed/,
    ],
    [
      'too many attempts',
      new AuthApiError('Rate limit', 429, 'over_request_rate_limit'),
      /Too many attempts/,
    ],
    ['a blocked account', new AuthApiError('Banned', 403, 'user_banned'), /blocked/],
    ['the client being offline', new AuthRetryableFetchError('Failed to fetch', 0), /No internet/],
    ["React Native's offline fetch error", new TypeError('Network request failed'), /No internet/],
    [
      'a server error',
      new AuthApiError('Database error', 500, 'unexpected_failure'),
      /Couldn't sign in/,
    ],
    ['something unknown', new AuthUnknownError('???', null), /Couldn't sign in/],
    ['a non-error value', 'boom', /Couldn't sign in/],
  ])('explains %s in plain words', (_label, error, expected) => {
    expect(signInErrorMessage(error)).toMatch(expected);
  });

  it('never repeats raw server text', () => {
    const error = new AuthApiError(
      'internal: pq relation "auth.users" token=abc',
      500,
      'unexpected_failure',
    );
    expect(signInErrorMessage(error)).not.toMatch(/pq|token|auth\.users/);
  });
});
