import { backupMessage, explainBackupError } from '../backup-message';

const base = {
  state: 'idle' as const,
  pending: 0,
  online: true,
  lastError: null,
  lastBackupAt: null,
};

describe('backupMessage', () => {
  it('says everything is backed up, with the time when known', () => {
    expect(backupMessage(base).text).toBe('Everything is backed up.');
    const at = new Date(2026, 11, 16, 9, 5);
    expect(backupMessage({ ...base, lastBackupAt: at }).text).toBe(
      'Everything is backed up (last at 09:05).',
    );
  });

  it('explains waiting changes offline, after a failure, and while uploading', () => {
    expect(backupMessage({ ...base, pending: 3, online: false }).text).toBe(
      "3 changes waiting. They'll back up when you're online.",
    );
    expect(
      backupMessage({ ...base, pending: 1, state: 'failed', lastError: 'Network request failed' }),
    ).toEqual({
      text: "1 change waiting. Couldn't reach the internet. Trying again soon.",
      tone: 'danger',
    });
    expect(backupMessage({ ...base, pending: 2, state: 'uploading' }).text).toBe(
      'Backing up 2 changes…',
    );
  });
});

describe('explainBackupError', () => {
  it.each([
    ['TypeError: Network request failed', "Couldn't reach the internet."],
    ['JWT expired', 'The cloud refused the sign-in. Try signing out and in again.'],
    [
      'new row violates row-level security policy',
      'The cloud refused the sign-in. Try signing out and in again.',
    ],
    ['value too long', 'The cloud refused it (value too long).'],
  ])('%s', (raw, plain) => {
    expect(explainBackupError(raw)).toBe(plain);
  });
});
