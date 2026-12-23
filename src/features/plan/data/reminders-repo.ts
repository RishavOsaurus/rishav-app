import { loadCalendar } from '@/lib/calendar/preference';
import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import { dueLine } from '../domain/grouping';
import type { ReminderRow } from '../domain/types';

export function listReminders(db: Db, taskId: string): Promise<ReminderRow[]> {
  return db.all<ReminderRow>(
    'SELECT * FROM task_reminders WHERE task_id = ? AND deleted_at IS NULL ORDER BY fire_at',
    [taskId],
  );
}

/** A reminder joined with its task's title and due line, for scheduling notifications. */
export type ScheduledReminder = {
  id: string;
  task_id: string;
  fire_at: string;
  title: string;
  body: string;
  style: AlertStyle;
};

/** Reminders of open tasks that haven't fired yet, soonest first. */
export async function listFutureReminders(db: Db, now = new Date()): Promise<ScheduledReminder[]> {
  const rows = await db.all<
    Omit<ScheduledReminder, 'body'> & { due_date: string | null; due_time: string | null }
  >(
    `SELECT r.id, r.task_id, r.fire_at, r.alert_style AS style, t.title, t.due_date, t.due_time
     FROM task_reminders r JOIN tasks t ON t.id = r.task_id
     WHERE r.deleted_at IS NULL AND t.deleted_at IS NULL AND t.completed_at IS NULL AND r.fire_at > ?
     ORDER BY r.fire_at`,
    [nowIso(now)],
  );
  const cal = loadCalendar();
  return rows.map(({ due_date, due_time, ...r }) => ({
    ...r,
    body: dueLine(due_date, due_time, cal),
  }));
}

export async function addReminder(
  db: Db,
  taskId: string,
  fireAt: Date,
  now = new Date(),
  alert_style: AlertStyle = 'notification',
): Promise<ReminderRow> {
  const at = nowIso(now);
  const row: ReminderRow = {
    id: newId(),
    task_id: taskId,
    fire_at: fireAt.toISOString(),
    alert_style,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await db.transaction((tx) => saveAndQueue(tx, 'task_reminders', row, 'insert', now));
  return row;
}

/** Whether an alarm that went off is still wanted: its reminder and task are there, and not done. */
export async function isTaskAlarmLive(db: Db, reminderId: string): Promise<boolean> {
  const row = await db.get(
    `SELECT 1 AS x FROM task_reminders r JOIN tasks t ON t.id = r.task_id
     WHERE r.id = ? AND r.alert_style = 'alarm' AND r.deleted_at IS NULL
       AND t.deleted_at IS NULL AND t.completed_at IS NULL`,
    [reminderId],
  );
  return row !== null;
}

/** Moves a reminder to a new time (used by Snooze). */
export async function moveReminder(
  db: Db,
  id: string,
  fireAt: Date,
  now = new Date(),
): Promise<ReminderRow | null> {
  return db.transaction(async (tx) => {
    const current = await tx.get<ReminderRow>(
      'SELECT * FROM task_reminders WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return null;
    const row = { ...current, fire_at: fireAt.toISOString(), updated_at: nowIso(now) };
    await saveAndQueue(tx, 'task_reminders', row, 'update', now);
    return row;
  });
}

export async function deleteReminder(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<ReminderRow>(
      'SELECT * FROM task_reminders WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return;
    const at = nowIso(now);
    await saveAndQueue(
      tx,
      'task_reminders',
      { ...current, deleted_at: at, updated_at: at },
      'delete',
      now,
    );
  });
}
