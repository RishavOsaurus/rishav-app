import { OWNER_EMAIL, OWNER_PASSWORD, supabaseFake } from '../../../../jest/supabase-fake';
import { signIn, signOut } from '../actions';

beforeEach(() => supabaseFake.reset(false));

describe('signIn', () => {
  it('signs in with the right email and password', async () => {
    await expect(signIn({ email: OWNER_EMAIL, password: OWNER_PASSWORD })).resolves.toEqual({
      ok: true,
    });
    expect(supabaseFake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
    });
  });

  it('returns a plain message for a wrong password', async () => {
    await expect(signIn({ email: OWNER_EMAIL, password: 'nope' })).resolves.toEqual({
      ok: false,
      message: "That email and password don't match.",
    });
  });

  it('returns a plain message instead of throwing when offline', async () => {
    supabaseFake.failNextSignIn(new TypeError('Network request failed'));
    await expect(signIn({ email: OWNER_EMAIL, password: OWNER_PASSWORD })).resolves.toEqual({
      ok: false,
      message: 'No internet connection. Check your connection and try again.',
    });
  });
});

describe('signOut', () => {
  it('signs out on this phone only, which also works offline', async () => {
    await signOut();
    expect(supabaseFake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
