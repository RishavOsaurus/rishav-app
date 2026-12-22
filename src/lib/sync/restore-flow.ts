import type { QueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { notifyLocalChange } from '@/lib/local-changes';
import { getSupabase } from '@/lib/supabase';

import { supabaseTables, type CloudTables } from './cloud';
import {
  cloudSummary,
  growthSummary,
  isLocalEmpty,
  peopleCount,
  restoreFromCloud,
} from './restore';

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
  const [{ tasks, projects }, { habits, goals }, people] = await Promise.all([
    cloudSummary(cloud),
    growthSummary(cloud),
    peopleCount(cloud),
  ]);
  if (tasks + projects + habits + goals + people === 0) return;
  const parts = [
    tasks ? count(tasks, 'task', 'tasks') : null,
    projects ? count(projects, 'project', 'projects') : null,
    habits ? count(habits, 'habit', 'habits') : null,
    goals ? count(goals, 'goal', 'goals') : null,
    people ? count(people, 'person', 'people') : null,
  ].filter((p): p is string => p !== null);
  const what =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  Alert.alert('Restore your backup?', `Your cloud backup has ${what}. Put them on this phone?`, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Restore', onPress: () => void runRestore(queryClient, cloud) },
  ]);
}
