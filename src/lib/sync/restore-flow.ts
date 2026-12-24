import type { QueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { notifyLocalChange } from '@/lib/local-changes';
import { getSupabase } from '@/lib/supabase';

import { supabaseTables, type CloudTables } from './cloud';
import type { SyncedTable } from './outbox';
import { isLocalEmpty, restoreFromCloud } from './restore';

/** What the offer mentions: table, one, many. */
const OFFERED: readonly [SyncedTable, string, string][] = [
  ['tasks', 'task', 'tasks'],
  ['projects', 'project', 'projects'],
  ['habits', 'habit', 'habits'],
  ['goals', 'goal', 'goals'],
  ['people', 'person', 'people'],
  ['accounts', 'money account', 'money accounts'],
  ['documents', 'document', 'documents'],
  ['notes', 'note', 'notes'],
  ['journal_entries', 'journal entry', 'journal entries'],
  ['memories', 'memory', 'memories'],
  ['bookmarks', 'bookmark', 'bookmarks'],
];

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Restores, then refreshes every screen and reschedules reminders. Tells the person how it went. */
export async function runRestore(
  queryClient: QueryClient,
  cloud: CloudTables = supabaseTables(getSupabase()),
) {
  try {
    const restored = await restoreFromCloud(getAppDb(), cloud);
    notifyLocalChange();
    await queryClient.invalidateQueries();
    Alert.alert(
      'Restored',
      restored === 0 ? 'Your backup was empty.' : 'Your backup is back on this phone.',
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    Alert.alert(
      'Couldn’t restore',
      `Nothing on this phone was changed. Check your connection and try again from Profile.\n\n(${reason})`,
    );
  }
}

/**
 * On a phone with no tasks yet, offers to bring back what's in the cloud
 * backup. Asked once per launch, and only if the backup has something.
 */
export async function offerRestoreIfEmpty(
  queryClient: QueryClient,
  cloud: CloudTables = supabaseTables(getSupabase()),
) {
  if (!(await isLocalEmpty(getAppDb()))) return;
  const counts = await Promise.all(OFFERED.map(([table]) => cloud.count(table)));
  const parts = OFFERED.flatMap(([, one, many], i) =>
    counts[i] > 0 ? [count(counts[i], one, many)] : [],
  );
  if (parts.length === 0) return;
  const what =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  Alert.alert('Restore your backup?', `Your cloud backup has ${what}. Put them on this phone?`, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Restore', onPress: () => void runRestore(queryClient, cloud) },
  ]);
}
