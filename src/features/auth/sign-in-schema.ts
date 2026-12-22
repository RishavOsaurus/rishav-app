import { z } from 'zod';

export const signInSchema = z.object({
  // Trim and lowercase first, so a stray space from autofill doesn't fail the check.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Enter a valid email address.' })),
  password: z.string().min(1, { error: 'Enter your password.' }),
});

export type SignInValues = z.input<typeof signInSchema>;
export type SignInData = z.output<typeof signInSchema>;
