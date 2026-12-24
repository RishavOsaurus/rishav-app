import type { Db, SqlValue } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { nowIso } from '@/lib/time';

/**
 * Tables that are backed up to Supabase, parents first: a row is always
 * uploaded after the rows it points to.
 */
export const SYNCED_TABLES = [
  'projects',
  'tasks',
  'subtasks',
  'task_reminders',
  'goals',
  'milestones',
  'habits',
  'habit_logs',
  'resolutions',
  'resolution_habits',
  'people',
  'important_dates',
  'document_folders',
  'documents',
  'document_versions',
  'accounts',
  'categories',
  'recurring_transactions',
  'transactions',
  'transaction_splits',
  'budgets',
  'savings_goals',
  'savings_contributions',
  'debts',
  'debt_repayments',
  'collections',
  'notes',
  'journal_entries',
  'memories',
  'bookmarks',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export type SyncedRow = { id: string; updated_at: string } & Record<string, SqlValue>;

export type OutboxEntry = {
  id: string;
  entity: SyncedTable;
  entity_id: string;
  op: 'insert' | 'update' | 'delete';
  payload: string;
  created_at: string;
  attempts: number;
  last_error: string | null;
};

/**
 * Saves a row locally and queues it for backup, in the caller's transaction,
 * so the two can never get out of step. The row is written whole (insert or
 * replace by id); "delete" means a soft delete (`deleted_at` set).
 */
export async function saveAndQueue(
  tx: Db,
  table: SyncedTable,
  row: SyncedRow,
  op: OutboxEntry['op'],
  now: Date = new Date(),
): Promise<void> {
  const columns = Object.keys(row);
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  // Table and column names come from our own code, never from input.
  await tx.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})
     ON CONFLICT (id) DO UPDATE SET ${updates}`,
    columns.map((c) => row[c]),
  );
  await tx.run(
    `INSERT INTO sync_outbox (id, entity, entity_id, op, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [newId(), table, row.id, op, JSON.stringify(row), nowIso(now)],
  );
}

/** Changes waiting to be backed up. */
export async function pendingCount(db: Db): Promise<number> {
  const row = await db.get<{ n: number }>('SELECT count(*) AS n FROM sync_outbox');
  return row?.n ?? 0;
}
