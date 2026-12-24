import type { Db, SqlValue } from '@/lib/db/database';

import type { CloudTables } from './cloud';
import { SYNCED_TABLES, type SyncedRow, type SyncedTable } from './outbox';

const PAGE = 500;
/** Columns holding instants: the cloud writes "+00:00", the phone "Z"; both become the phone's form. */
const INSTANT_COLUMNS = new Set([
  'created_at',
  'updated_at',
  'deleted_at',
  'completed_at',
  'fire_at',
  'finished_at',
  'archived_at',
  'paused_at',
  'closed_at',
  'trashed_at',
]);

/** True when this phone has no backed-up data of its own (a new install or a reset). */
export async function isLocalEmpty(db: Db): Promise<boolean> {
  for (const table of SYNCED_TABLES) {
    if (await db.get(`SELECT 1 AS x FROM ${table} LIMIT 1`)) return false;
  }
  return true;
}

export type CloudSummary = { projects: number; tasks: number };

export type GrowthSummary = { habits: number; goals: number };

export async function growthSummary(cloud: CloudTables): Promise<GrowthSummary> {
  const [habits, goals] = await Promise.all([cloud.count('habits'), cloud.count('goals')]);
  return { habits, goals };
}

/** How many people the backup holds (2c), for the restore offer. */
export const peopleCount = (cloud: CloudTables): Promise<number> => cloud.count('people');

/** How many money accounts the backup holds (3a), for the restore offer. */
export const accountCount = (cloud: CloudTables): Promise<number> => cloud.count('accounts');

export async function cloudSummary(cloud: CloudTables): Promise<CloudSummary> {
  const [projects, tasks] = await Promise.all([cloud.count('projects'), cloud.count('tasks')]);
  return { projects, tasks };
}

/**
 * Copies the backup onto this phone. Rows the phone doesn't have are added;
 * rows it has are replaced only if the backup's copy is newer, so nothing
 * newer on the phone is lost. Everything is read first, then written in one
 * transaction, so a dropped connection can't leave half a restore. Restored
 * rows are already in the cloud, so they're not queued for backup again.
 */
export async function restoreFromCloud(db: Db, cloud: CloudTables): Promise<number> {
  const all = new Map<SyncedTable, SyncedRow[]>();
  for (const table of SYNCED_TABLES) {
    const rows: SyncedRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = await cloud.page(table, from, from + PAGE - 1);
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    all.set(table, rows);
  }

  let restored = 0;
  const waiting = (await db.get('SELECT 1 AS x FROM sync_outbox LIMIT 1')) !== null;
  await db.transaction(async (tx) => {
    for (const table of SYNCED_TABLES) {
      const local = new Set(
        (await tx.all<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name),
      );
      for (const raw of all.get(table) ?? []) {
        const row = normalize(raw, local);
        if (!(await makeRoom(tx, table, row))) continue;
        const columns = Object.keys(row);
        const updates = columns
          .filter((c) => c !== 'id')
          .map((c) => `${c} = excluded.${c}`)
          .join(', ');
        await tx.run(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})
           ON CONFLICT (id) DO UPDATE SET ${updates} WHERE excluded.updated_at > ${table}.updated_at`,
          columns.map((c) => row[c]),
        );
        // An older change still waiting here mustn't overwrite the newer one later.
        if (waiting) {
          await tx.run(
            `DELETE FROM sync_outbox WHERE entity = ? AND entity_id = ?
               AND json_extract(payload, '$.updated_at') < ?`,
            [table, row.id, row.updated_at],
          );
        }
        restored += 1;
      }
    }
  });
  return restored;
}

/**
 * Two phones can each make a row where only one may exist: a habit's count for
 * a day, or a person's birthday. The newest stays. False when that's the one
 * already here, so the backup's copy is left out.
 */
async function makeRoom(
  tx: Db,
  table: SyncedTable,
  row: Record<string, SqlValue>,
): Promise<boolean> {
  let rival: { id: string; updated_at: string } | null = null;
  if (table === 'habit_logs') {
    rival = await tx.get(
      'SELECT id, updated_at FROM habit_logs WHERE habit_id = ? AND day = ? AND id <> ?',
      [row.habit_id, row.day, row.id],
    );
  } else if (table === 'important_dates' && row.kind === 'birthday' && row.deleted_at === null) {
    rival = await tx.get(
      `SELECT id, updated_at FROM important_dates
       WHERE person_id = ? AND kind = 'birthday' AND deleted_at IS NULL AND id <> ?`,
      [row.person_id, row.id],
    );
  }
  if (!rival) return true;
  const same = await tx.get<{ updated_at: string }>(
    `SELECT updated_at FROM ${table} WHERE id = ?`,
    [row.id],
  );
  const incoming = String(row.updated_at);
  if (rival.updated_at >= incoming || (same && same.updated_at >= incoming)) return false;
  await tx.run(`DELETE FROM ${table} WHERE id = ?`, [rival.id]);
  await tx.run('DELETE FROM sync_outbox WHERE entity = ? AND entity_id = ?', [table, rival.id]);
  return true;
}

/** Keeps only the phone's columns and puts instants in the phone's format. */
function normalize(row: SyncedRow, columns: Set<string>): Record<string, SqlValue> {
  const out: Record<string, SqlValue> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!columns.has(key)) continue;
    out[key] =
      INSTANT_COLUMNS.has(key) && typeof value === 'string'
        ? new Date(value).toISOString()
        : (value as SqlValue);
  }
  return out;
}
