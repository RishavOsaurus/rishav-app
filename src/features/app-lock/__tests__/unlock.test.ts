import type { LocalAuthenticationResult } from 'expo-local-authentication';

import { attemptUnlock, outcomeForError } from '../unlock';

const fakeAuth = (level: number, result: LocalAuthenticationResult | Error) => ({
  getEnrolledLevelAsync: jest.fn(async () => level),
  authenticateAsync: jest.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  }),
});

describe('attemptUnlock', () => {
  it('unlocks when Face ID or the passcode succeeds', async () => {
    const auth = fakeAuth(3, { success: true });
    await expect(attemptUnlock(auth)).resolves.toEqual({ kind: 'unlocked' });
    expect(auth.authenticateAsync).toHaveBeenCalledWith(
      expect.not.objectContaining({ disableDeviceFallback: true }),
    );
  });

  it('works with only a passcode set up', async () => {
    await expect(attemptUnlock(fakeAuth(1, { success: true }))).resolves.toEqual({
      kind: 'unlocked',
    });
  });

  it('reports "unavailable" without prompting when nothing is set up', async () => {
    const auth = fakeAuth(0, { success: true });
    await expect(attemptUnlock(auth)).resolves.toEqual({ kind: 'unavailable' });
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
  });

  it('stays locked quietly when the owner cancels', async () => {
    await expect(
      attemptUnlock(fakeAuth(3, { success: false, error: 'user_cancel' })),
    ).resolves.toEqual({
      kind: 'locked',
      message: null,
    });
  });

  it('stays locked with a message instead of crashing if the prompt throws', async () => {
    await expect(attemptUnlock(fakeAuth(3, new Error('native boom')))).resolves.toEqual({
      kind: 'locked',
      message: "Couldn't unlock. Try again.",
    });
  });
});

describe('outcomeForError', () => {
  it.each([
    ['system_cancel', { kind: 'locked', message: null }],
    ['app_cancel', { kind: 'locked', message: null }],
    ['not_enrolled', { kind: 'unavailable' }],
    ['passcode_not_set', { kind: 'unavailable' }],
    ['not_available', { kind: 'unavailable' }],
    ['lockout', { kind: 'locked', message: expect.stringMatching(/Too many tries/) }],
    ['authentication_failed', { kind: 'locked', message: "That didn't match. Try again." }],
    ['unknown', { kind: 'locked', message: "Couldn't unlock. Try again." }],
  ] as const)('%s', (error, expected) => {
    expect(outcomeForError(error)).toEqual(expected);
  });
});
