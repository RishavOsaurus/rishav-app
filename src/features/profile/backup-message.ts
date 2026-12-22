import type { BackupState } from '@/lib/sync/backup-status';

type Input = {
  state: BackupState;
  pending: number;
  online: boolean;
  lastError: string | null;
  lastBackupAt: Date | null;
};

const changes = (n: number) => (n === 1 ? '1 change' : `${n} changes`);
const time = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Turns a raw upload error into something a person can act on. */
export function explainBackupError(error: string): string {
  if (/network|fetch|timed? ?out|offline|connection/i.test(error))
    return "Couldn't reach the internet.";
  if (/jwt|auth|token|permission|row-level security|42501/i.test(error)) {
    return 'The cloud refused the sign-in. Try signing out and in again.';
  }
  return `The cloud refused it (${error}).`;
}

/** The one-line backup status for Profile, in plain words. */
export function backupMessage({ state, pending, online, lastError, lastBackupAt }: Input): {
  text: string;
  tone: 'default' | 'muted' | 'danger';
} {
  if (state === 'uploading') return { text: `Backing up ${changes(pending)}…`, tone: 'muted' };
  if (pending === 0) {
    return {
      text: lastBackupAt
        ? `Everything is backed up (last at ${time(lastBackupAt)}).`
        : 'Everything is backed up.',
      tone: 'default',
    };
  }
  if (!online)
    return {
      text: `${changes(pending)} waiting. They'll back up when you're online.`,
      tone: 'muted',
    };
  if (state === 'failed' && lastError) {
    return {
      text: `${changes(pending)} waiting. ${explainBackupError(lastError)} Trying again soon.`,
      tone: 'danger',
    };
  }
  return { text: `${changes(pending)} waiting to back up.`, tone: 'muted' };
}
