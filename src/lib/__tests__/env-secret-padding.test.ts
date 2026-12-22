import { isSecretKey } from '../env';

// JWT segments are unpadded base64url. Payload lengths that aren't a multiple
// of 3 bytes need "=" padding to decode on strict engines, so the check pads
// them itself. Each payload below has a different remainder.
const jwtFor = (payload: object) => {
  const segment = btoa(JSON.stringify(payload))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${segment}.sig`;
};

describe('isSecretKey with unpadded JWT payloads', () => {
  it.each([
    { role: 'service_role' },
    { role: 'service_role', a: 1 },
    { role: 'service_role', ab: 12 },
    { iss: 'supabase', role: 'service_role', exp: 9999999999 },
  ])('recognises service_role in %j', (payload) => {
    expect(isSecretKey(jwtFor(payload))).toBe(true);
  });

  it('still lets an anon key through', () => {
    expect(isSecretKey(jwtFor({ iss: 'supabase', role: 'anon', exp: 9999999999 }))).toBe(false);
  });

  it('decodes payloads even where atob rejects missing padding', () => {
    const original = globalThis.atob;
    globalThis.atob = (input: string) => {
      if (input.length % 4 !== 0) throw new Error('InvalidCharacterError');
      return original(input);
    };
    try {
      expect(isSecretKey(jwtFor({ role: 'service_role', a: 1 }))).toBe(true);
    } finally {
      globalThis.atob = original;
    }
  });
});
