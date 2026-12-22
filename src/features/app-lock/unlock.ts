import * as LocalAuthentication from 'expo-local-authentication';

export type UnlockOutcome =
  | { kind: 'unlocked' }
  /** No Face ID, fingerprint or passcode is set up on this phone. */
  | { kind: 'unavailable' }
  /** Still locked; `message` explains why, or is null when the owner just cancelled. */
  | { kind: 'locked'; message: string | null };

type LocalAuth = Pick<typeof LocalAuthentication, 'getEnrolledLevelAsync' | 'authenticateAsync'>;

/**
 * Asks for Face ID / fingerprint, with the device passcode as fallback (the
 * system offers it after a failed scan, and uses it directly where biometrics
 * aren't allowed, such as Face ID inside Expo Go).
 */
export async function attemptUnlock(auth: LocalAuth = LocalAuthentication): Promise<UnlockOutcome> {
  try {
    const level = await auth.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) return { kind: 'unavailable' };

    const result = await auth.authenticateAsync({
      promptMessage: 'Unlock The Rishav App',
      cancelLabel: 'Cancel',
    });
    if (result.success) return { kind: 'unlocked' };
    return outcomeForError(result.error);
  } catch {
    return { kind: 'locked', message: "Couldn't unlock. Try again." };
  }
}

export function outcomeForError(
  error: LocalAuthentication.LocalAuthenticationError,
): UnlockOutcome {
  switch (error) {
    case 'user_cancel':
    case 'system_cancel':
    case 'app_cancel':
    case 'user_fallback':
      return { kind: 'locked', message: null };
    case 'not_enrolled':
    case 'passcode_not_set':
    case 'not_available':
      return { kind: 'unavailable' };
    case 'lockout':
      return {
        kind: 'locked',
        message: 'Too many tries. Lock your phone, unlock it with your passcode, then try again.',
      };
    case 'authentication_failed':
      return { kind: 'locked', message: "That didn't match. Try again." };
    default:
      return { kind: 'locked', message: "Couldn't unlock. Try again." };
  }
}
