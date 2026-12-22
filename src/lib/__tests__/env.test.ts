import { EnvError, isSecretKey, parseEnv } from '../env';

const jwt = (payload: object) =>
  ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify(payload)).replace(/=+$/, ''), 'signature'].join('.');

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc123',
};

describe('parseEnv', () => {
  it('accepts a project URL and a publishable key', () => {
    expect(parseEnv(valid)).toEqual({
      supabaseUrl: 'https://abcdefgh.supabase.co',
      supabasePublishableKey: 'sb_publishable_abc123',
    });
  });

  it('accepts a legacy anon key and trims spaces and a trailing slash', () => {
    const anon = jwt({ role: 'anon' });
    expect(
      parseEnv({
        EXPO_PUBLIC_SUPABASE_URL: ' https://abcdefgh.supabase.co/ ',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ` ${anon} `,
      }),
    ).toEqual({ supabaseUrl: 'https://abcdefgh.supabase.co', supabasePublishableKey: anon });
  });

  it('explains missing settings by name', () => {
    expect(() => parseEnv({})).toThrow(EnvError);
    expect(() => parseEnv({})).toThrow(/EXPO_PUBLIC_SUPABASE_URL is missing/);
    expect(() => parseEnv({})).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing/);
    expect(() => parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: '' })).toThrow(/URL is missing/);
  });

  it('rejects a URL that is not https', () => {
    expect(() =>
      parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: 'http://abcdefgh.supabase.co' }),
    ).toThrow(/must be your https/);
    expect(() => parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: 'abcdefgh' })).toThrow(
      /must be your https/,
    );
  });

  it.each([
    ['a new-style secret key', 'sb_secret_abc123'],
    ['a legacy service_role key', jwt({ role: 'service_role' })],
  ])('refuses %s', (_label, key) => {
    expect(() => parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key })).toThrow(
      /SECRET key/,
    );
  });

  it('never puts the key value into the error message', () => {
    try {
      parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_TOPSECRET' });
    } catch (error) {
      expect((error as Error).message).not.toContain('TOPSECRET');
    }
    expect.assertions(1);
  });
});

describe('isSecretKey', () => {
  it('is false for publishable and anon keys and for junk', () => {
    expect(isSecretKey('sb_publishable_abc')).toBe(false);
    expect(isSecretKey(jwt({ role: 'anon' }))).toBe(false);
    expect(isSecretKey('a.b.c')).toBe(false);
  });
});
