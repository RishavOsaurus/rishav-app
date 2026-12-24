import type { QueryClient } from '@tanstack/react-query';

import { OwnerError } from '@/lib/confirm';
import { getAppDb } from '@/lib/db/app-db';
import { notifyLocalChange } from '@/lib/local-changes';
import { getSupabase } from '@/lib/supabase';
import { backUp } from '@/lib/sync/backup-engine';
import { useBackupStatus } from '@/lib/sync/backup-status';
import { supabaseTables, type CloudTables } from '@/lib/sync/cloud';
import { restoreFromCloud } from '@/lib/sync/restore';

import { explainBackupError } from './backup-message';

/**
 * Fetches what's newer in the cloud, then sends what's waiting here. In that
 * order, so when the same thing was changed on two phones the newest change
 * wins, whichever phone syncs last.
 */
export async function syncNow(
  queryClient: QueryClient,
  cloud: CloudTables = supabaseTables(getSupabase()),
): Promise<void> {
  try {
    await restoreFromCloud(getAppDb(), cloud);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new OwnerError(`${explainBackupError(reason)} Nothing on this phone was changed.`);
  } finally {
    // Whatever happened, still try to send what's here.
    await backUp({ cloud, force: true });
  }
  notifyLocalChange();
  await queryClient.invalidateQueries();
  const { state, lastError } = useBackupStatus.getState();
  if (state === 'failed' && lastError) throw new OwnerError(explainBackupError(lastError));
}
