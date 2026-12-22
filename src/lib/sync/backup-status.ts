import { create } from 'zustand';

export type BackupState = 'idle' | 'uploading' | 'failed';

type BackupStatus = {
  state: BackupState;
  /** Changes on this phone not yet in the cloud. */
  pending: number;
  /** When the last upload finished cleanly (this session). */
  lastBackupAt: Date | null;
  /** Plain message of the last failure, for the Profile screen. */
  lastError: string | null;
  /** False while the phone has no connection. */
  online: boolean;
};

export const useBackupStatus = create<BackupStatus>(() => ({
  state: 'idle',
  pending: 0,
  lastBackupAt: null,
  lastError: null,
  online: true,
}));

export const setBackupStatus = (patch: Partial<BackupStatus>) => useBackupStatus.setState(patch);
