import type { SupabaseClient } from '@supabase/supabase-js';

import type { SyncedRow, SyncedTable } from './outbox';

/**
 * The little the backup needs from the cloud. Kept narrow so it can be tested
 * against an in-memory fake, and so later modules reuse it unchanged.
 */
export type CloudTables = {
  /** Insert or update rows by id. Throws if the cloud refuses. */
  upsert(table: SyncedTable, rows: SyncedRow[]): Promise<void>;
  /** One page of a table, ordered by id (from/to inclusive, like Supabase's range). */
  page(table: SyncedTable, from: number, to: number): Promise<SyncedRow[]>;
  /** How many rows a table holds for the signed-in owner. */
  count(table: SyncedTable): Promise<number>;
};

export class CloudError extends Error {}

export function supabaseTables(client: SupabaseClient): CloudTables {
  return {
    async upsert(table, rows) {
      const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
      if (error) throw new CloudError(error.message);
    },
    async page(table, from, to) {
      // user_id is the cloud's own column; the phone's rows don't have it.
      const { data, error } = await client.from(table).select('*').order('id').range(from, to);
      if (error) throw new CloudError(error.message);
      return (data ?? []).map(({ user_id: _owner, ...row }) => row as SyncedRow);
    },
    async count(table) {
      const { count, error } = await client
        .from(table)
        .select('id', { count: 'exact', head: true });
      if (error) throw new CloudError(error.message);
      return count ?? 0;
    },
  };
}
