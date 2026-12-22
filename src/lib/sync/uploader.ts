import type { Db } from '@/lib/db/database';

import type { CloudTables } from './cloud';
import { SYNCED_TABLES, type OutboxEntry, type SyncedRow } from './outbox';

const BATCH = 200;
const MAX_ERROR_LENGTH = 300;

export type UploadResult = { uploaded: number; failed: string | null };

/**
 * Sends waiting changes to the cloud, oldest first. Several changes to the
 * same row become one (the newest). Parents go before children (projects,
 * tasks, then steps and reminders). An outbox entry is removed only after the
 * cloud has accepted it; on failure the entries stay, with the attempt
 * counted and the error message noted (never the row itself).
 */
export async function uploadPending(db: Db, cloud: CloudTables): Promise<UploadResult> {
  let uploaded = 0;
  for (;;) {
    const entries = await db.all<OutboxEntry>(
      'SELECT * FROM sync_outbox ORDER BY created_at, rowid LIMIT ?',
      [BATCH],
    );
    if (entries.length === 0) return { uploaded, failed: null };

    // Newest payload per row; remember every entry it covers.
    const latest = new Map<
      string,
      { table: OutboxEntry['entity']; row: SyncedRow; ids: string[] }
    >();
    for (const e of entries) {
      const key = `${e.entity}:${e.entity_id}`;
      const ids = latest.get(key)?.ids ?? [];
      latest.set(key, {
        table: e.entity,
        row: JSON.parse(e.payload) as SyncedRow,
        ids: [...ids, e.id],
      });
    }

    for (const table of SYNCED_TABLES) {
      const group = [...latest.values()].filter((x) => x.table === table);
      if (group.length === 0) continue;
      const ids = group.flatMap((x) => x.ids);
      try {
        await cloud.upsert(
          table,
          group.map((x) => x.row),
        );
      } catch (error) {
        const message = (error instanceof Error ? error.message : String(error)).slice(
          0,
          MAX_ERROR_LENGTH,
        );
        await markFailed(db, ids, message);
        return { uploaded, failed: message };
      }
      await removeEntries(db, ids);
      uploaded += group.length;
    }

    // Entries for tables this version doesn't know: leave them, and stop
    // rather than loop on them forever.
    const unknown = entries.filter((e) => !(SYNCED_TABLES as readonly string[]).includes(e.entity));
    if (unknown.length > 0) return { uploaded, failed: `Unknown table: ${unknown[0].entity}` };
  }
}

async function removeEntries(db: Db, ids: string[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const id of ids) await tx.run('DELETE FROM sync_outbox WHERE id = ?', [id]);
  });
}

async function markFailed(db: Db, ids: string[], message: string): Promise<void> {
  await db.transaction(async (tx) => {
    for (const id of ids) {
      await tx.run('UPDATE sync_outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?', [
        message,
        id,
      ]);
    }
  });
}

/** Wait before retrying after `failures` failures in a row: 5 s, 10 s, 20 s … up to 5 min. */
export const backoffMs = (failures: number) =>
  Math.min(5_000 * 2 ** Math.max(0, failures - 1), 5 * 60_000);
