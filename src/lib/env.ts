import { z } from 'zod';

/**
 * The app's settings, read from `.env` (see `.env.example`). Expo inlines
 * EXPO_PUBLIC_* values at build time, which is why each one is read by its
 * full literal name below.
 */
export type AppEnv = {
  supabaseUrl: string;
  supabasePublishableKey: string;
};

export class EnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvError';
  }
}

/** True for keys that bypass Row Level Security and must never ship in the app. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  // Legacy keys are JWTs; the payload says which role they carry.
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    // JWTs use unpadded base64url; restore standard base64 with padding so
    // every engine's atob (Hermes included) decodes it rather than throwing.
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    return (JSON.parse(json) as { role?: unknown }).role === 'service_role';
  } catch {
    return false;
  }
}

const schema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z
    .string({ error: 'is missing' })
    .trim()
    .min(1, 'is missing')
    .pipe(z.url({ protocol: /^https$/, error: 'must be your https://… Project URL' })),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: 'is missing' })
    .trim()
    .min(1, 'is missing')
    .refine((key) => !isSecretKey(key), {
      error:
        'is a SECRET key. Use the publishable (anon) key instead, and rotate the secret key in Supabase.',
    }),
});

/** Validates raw settings; throws an EnvError that says exactly what to fix. */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `• ${issue.path.join('.')} ${issue.message}`,
    );
    throw new EnvError(
      `The app's Supabase settings need fixing in your .env file:\n${problems.join('\n')}\n` +
        'See .env.example, then restart Expo with: npx expo start --clear',
    );
  }
  return {
    supabaseUrl: result.data.EXPO_PUBLIC_SUPABASE_URL.replace(/\/+$/, ''),
    supabasePublishableKey: result.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

/** The real settings for this build. */
export function readEnv(): AppEnv {
  return parseEnv({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}
