import * as Notifications from 'expo-notifications';

import type { Db } from '@/lib/db/database';

import { REMINDER_CHANNEL } from './permission';
import { reconcile, signatureOf, type DesiredReminder } from './reconcile';

/** Notification category with the Snooze and Mark done buttons. No ":" or "-" allowed. */
export const REMINDER_CATEGORY = 'taskreminder';
/** A habit's daily reminder: only "Mark done". */
export const HABIT_CATEGORY = 'habitreminder';

export type ReminderData = { taskId: string; reminderId: string; signature: string };
export type HabitReminderData = {
  kind: 'habit';
  habitId: string;
  day: string;
  reminderId: string;
  signature: string;
};

/** A birthday or important date: no buttons; a tap opens the person. */
export type PersonReminderData = {
  kind: 'person';
  personId: string;
  reminderId: string;
  signature: string;
};

/** A bill, debt or document: no buttons; a tap opens its page. */
export type LinkReminderData = {
  kind: 'link';
  page: string;
  reminderId: string;
  signature: string;
};

/** Where the reminders that should exist come from (the Plan repository). */
export type ReminderSource = (db: Db, now: Date) => Promise<DesiredReminder[]>;

/** Sets the phone's alarms and returns the ids of the reminders that got one. */
export type AlarmSetter = (
  db: Db,
  wanted: readonly DesiredReminder[],
  now: Date,
) => Promise<Set<string>>;

const noAlarms: AlarmSetter = async () => new Set();

let running: Promise<void> | null = null;
let again = false;

/**
 * Makes the phone's scheduled notifications match the database. Calls that
 * arrive while one is running are folded into a single re-run afterwards.
 */
export function syncReminders(
  db: Db,
  source: ReminderSource,
  now: () => Date = () => new Date(),
  setAlarms: AlarmSetter = noAlarms,
): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce(db, source, now(), setAlarms);
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce(
  db: Db,
  source: ReminderSource,
  now: Date,
  setAlarms: AlarmSetter,
): Promise<void> {
  const all = await source(db, now);
  // Alarms have their own permission, so they come before the notification check.
  const ringing = await setAlarms(
    db,
    all.filter((r) => r.style === 'alarm'),
    now,
  ).catch((error) => {
    if (__DEV__) console.warn('[alarms]', error);
    return new Set<string>();
  });

  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    if (__DEV__) console.log(`[reminders] not scheduling: notifications are ${permission.status}`);
    return;
  }

  // An alarm the phone couldn't set still arrives, as a notification.
  const desired = all.filter((r) => !ringing.has(r.id));
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => {
    const data = n.content.data as Partial<ReminderData> | undefined;
    return {
      identifier: n.identifier,
      signature: typeof data?.signature === 'string' ? data.signature : null,
    };
  });
  const { cancel, schedule } = reconcile(desired, scheduled, now);

  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const r of schedule) {
    const data: ReminderData | HabitReminderData | PersonReminderData | LinkReminderData =
      r.kind === 'habit'
        ? {
            kind: 'habit',
            habitId: r.task_id,
            day: r.day ?? '',
            reminderId: r.id,
            signature: signatureOf(r),
          }
        : r.kind === 'person'
          ? { kind: 'person', personId: r.task_id, reminderId: r.id, signature: signatureOf(r) }
          : r.kind === 'link'
            ? { kind: 'link', page: r.task_id, reminderId: r.id, signature: signatureOf(r) }
            : { taskId: r.task_id, reminderId: r.id, signature: signatureOf(r) };
    const category =
      r.kind === 'habit'
        ? HABIT_CATEGORY
        : r.kind === 'person' || r.kind === 'link'
          ? undefined
          : REMINDER_CATEGORY;
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        title: r.title,
        body: r.body ?? 'Reminder',
        data,
        ...(category ? { categoryIdentifier: category } : {}),
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(r.fire_at),
        channelId: REMINDER_CHANNEL,
      },
    });
  }
  if (__DEV__ && (cancel.length > 0 || schedule.length > 0)) {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    const times = schedule.map((r) => new Date(r.fire_at).toLocaleString()).join(', ');
    console.log(
      `[reminders] scheduled ${schedule.length}${times ? ` (${times})` : ''}, cancelled ${cancel.length}; ${pending.length} waiting on the phone`,
    );
  }
}
