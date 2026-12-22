import { getAppDb } from '@/lib/db/app-db';
import { getSupabase } from '@/lib/supabase';

import { setBackupStatus, useBackupStatus } from './backup-status';
import { supabaseTables, type CloudTables } from './cloud';
import { pendingCount } from './outbox';
import { backoffMs, uploadPending } from './uploader';

let running: Promise<void> | null = null;
let again = false;
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

type Options = { cloud?: CloudTables; force?: boolean };

/**
 * Backs up waiting changes now. One upload at a time: a call during an upload
 * makes it run once more afterwards. After a failure it waits (5 s, 10 s, …
 * up to 5 min) unless forced ("Back up now", connection restored).
 */
export function backUp({ cloud, force = false }: Options = {}): Promise<void> {
  if (force) failures = 0;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await backUpOnce(cloud ?? supabaseTables(getSupabase()));
      } while (again && failures === 0);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function backUpOnce(cloud: CloudTables): Promise<void> {
  const db = getAppDb();
  if ((await pendingCount(db)) === 0) {
    setBackupStatus({ state: 'idle', pending: 0, lastError: null });
    return;
  }
  setBackupStatus({ state: 'uploading' });
  let failed: string | null;
  try {
    ({ failed } = await uploadPending(db, cloud));
  } catch (error) {
    failed = error instanceof Error ? error.message : String(error);
  }
  const pending = await pendingCount(db);
  if (failed) {
    failures += 1;
    setBackupStatus({ state: 'failed', pending, lastError: failed });
    scheduleRetry(backoffMs(failures));
  } else {
    failures = 0;
    setBackupStatus({ state: 'idle', pending, lastError: null, lastBackupAt: new Date() });
  }
}

function scheduleRetry(ms: number) {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (useBackupStatus.getState().online) void backUp();
  }, ms);
}

/** Refreshes the "waiting" count without uploading. */
export async function refreshPending(): Promise<void> {
  setBackupStatus({ pending: await pendingCount(getAppDb()) });
}

/** Stops retries (sign-out, tests). */
export function stopBackups(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  failures = 0;
  again = false;
}
