import type { CloudTables } from '@/lib/sync/cloud';
import type { SyncedRow, SyncedTable } from '@/lib/sync/outbox';

/**
 * An in-memory cloud for backup and restore tests. Upserts are checked for
 * parent-before-child order, like the real foreign keys.
 */
export function createCloudFake() {
  const tables = new Map<SyncedTable, Map<string, SyncedRow>>();
  const table = (name: SyncedTable) => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name)!;
  };
  const parentOf: Partial<Record<SyncedTable, [string, SyncedTable]>> = {
    tasks: ['project_id', 'projects'],
    subtasks: ['task_id', 'tasks'],
    task_reminders: ['task_id', 'tasks'],
  };
  let failNext: { table: SyncedTable | '*'; message: string } | null = null;
  const calls: { table: SyncedTable; ids: string[] }[] = [];

  const cloud: CloudTables = {
    async upsert(name, rows) {
      if (failNext && (failNext.table === '*' || failNext.table === name)) {
        const { message } = failNext;
        failNext = null;
        throw new Error(message);
      }
      const parent = parentOf[name];
      for (const row of rows) {
        const ref = parent ? (row[parent[0]] as string | null) : null;
        if (parent && ref && !table(parent[1]).has(ref)) {
          throw new Error(`insert or update on table "${name}" violates foreign key constraint`);
        }
      }
      calls.push({ table: name, ids: rows.map((r) => r.id) });
      for (const row of rows) table(name).set(row.id, { ...row });
    },
    async page(name, from, to) {
      return [...table(name).values()].sort((a, b) => a.id.localeCompare(b.id)).slice(from, to + 1);
    },
    async count(name) {
      return table(name).size;
    },
  };

  return {
    cloud,
    calls,
    rows: (name: SyncedTable) => [...table(name).values()],
    failNextUpsert(message = 'Network request failed', name: SyncedTable | '*' = '*') {
      failNext = { table: name, message };
    },
  };
}
