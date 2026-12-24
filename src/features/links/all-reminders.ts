import type { Href } from 'expo-router';

import { listHabitReminders } from '@/features/growth/data/habit-reminders';
import { habitHref } from '@/features/growth/routes';
import { listPersonReminders } from '@/features/people/data/person-reminders';
import { personHref } from '@/features/people/routes';
import { listFutureReminders } from '@/features/plan/data/reminders-repo';
import type { Db } from '@/lib/db/database';
import { readLinkPage } from '@/lib/notifications/actions';
import type { DesiredReminder } from '@/lib/notifications/reconcile';

import { linkHref, listLinkReminders } from './link-reminders';

/** Every reminder still to come, from every part of the app. */
export async function listAllReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  return [
    ...(await listFutureReminders(db, now)),
    ...(await listHabitReminders(db, now)),
    ...(await listPersonReminders(db, now)),
    ...(await listLinkReminders(db, now)),
  ];
}

/** The page a reminder is about. */
export function reminderHref({ kind, task_id }: DesiredReminder): Href | null {
  if (kind === 'habit') return habitHref(task_id);
  if (kind === 'person') return personHref(task_id);
  if (kind === 'link') {
    const page = readLinkPage(task_id);
    return page && linkHref(page);
  }
  return { pathname: '/task/[id]', params: { id: task_id } };
}
