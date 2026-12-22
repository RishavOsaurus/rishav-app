import { signInSchema } from '../sign-in-schema';

describe('signInSchema', () => {
  it('cleans up the email before checking it', () => {
    expect(signInSchema.parse({ email: '  Owner@Example.COM ', password: 'pw' })).toEqual({
      email: 'owner@example.com',
      password: 'pw',
    });
  });

  it('keeps the password exactly as typed, spaces included', () => {
    expect(signInSchema.parse({ email: 'a@b.co', password: ' pass word ' }).password).toBe(
      ' pass word ',
    );
  });

  it.each([
    [{ email: '', password: 'pw' }, 'Enter a valid email address.'],
    [{ email: 'not-an-email', password: 'pw' }, 'Enter a valid email address.'],
    [{ email: 'a@b.co', password: '' }, 'Enter your password.'],
  ])('rejects %j with a plain message', (input, message) => {
    const result = signInSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.message)).toContain(message);
  });
});
