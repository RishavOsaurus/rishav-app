import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import { saveAndQueue } from '@/lib/sync/outbox';
import {
  addDays,
  daysBetween,
  localDateTimeToIso,
  nowIso,
  todayLocal,
  toLocalDate,
  type LocalDate,
} from '@/lib/time';

import { nextDue, parseRecurrence } from '../domain/recurrence';
import type { TaskData } from '../domain/schema';
import type { ReminderRow, SubtaskRow, TaskListItem, TaskRow } from '../domain/types';

const LIST_SELECT = `
  SELECT t.*,
    (SELECT count(*) FROM subtasks s WHERE s.task_id = t.id AND s.deleted_at IS NULL AND s.done = 1) AS subtasks_done,
    (SELECT count(*) FROM subtasks s WHERE s.task_id = t.id AND s.deleted_at IS NULL) AS subtasks_total,
    p.name AS project_name
  FROM tasks t LEFT JOIN projects p ON p.id = t.project_id AND p.deleted_at IS NULL`;

export async function getTask(db: Db, id: string): Promise<TaskRow | null> {
  return db.get<TaskRow>('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL', [id]);
}

/** Every open (not done, not deleted) task, for Today, Upcoming and Home. */
export function listOpenTasks(db: Db): Promise<TaskListItem[]> {
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE t.deleted_at IS NULL AND t.completed_at IS NULL`,
  );
}

export function listCompletedTasks(db: Db, limit = 200): Promise<TaskListItem[]> {
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE t.deleted_at IS NULL AND t.completed_at IS NOT NULL ORDER BY t.completed_at DESC LIMIT ?`,
    [limit],
  );
}

export function listProjectTasks(db: Db, projectId: string): Promise<TaskListItem[]> {
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE t.deleted_at IS NULL AND t.project_id = ?
     ORDER BY t.completed_at IS NOT NULL, t.due_date IS NULL, t.due_date, t.due_time, t.priority DESC, t.position`,
    [projectId],
  );
}

export function listTasksOn(db: Db, date: LocalDate): Promise<TaskListItem[]> {
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE t.deleted_at IS NULL AND t.completed_at IS NULL AND t.due_date = ?
     ORDER BY t.due_time IS NULL, t.due_time, t.priority DESC, t.position`,
    [date],
  );
}

/**
 * Finished tasks for a day: those due that day, and those ticked off that day
 * (in the phone's time zone), most recently finished first.
 */
export function listDoneOn(db: Db, date: LocalDate): Promise<TaskListItem[]> {
  const from = localDateTimeToIso(date, '00:00');
  const to = localDateTimeToIso(addDays(date, 1), '00:00');
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE t.deleted_at IS NULL AND t.completed_at IS NOT NULL
       AND (t.due_date = ? OR (t.completed_at >= ? AND t.completed_at < ?))
     ORDER BY t.completed_at DESC`,
    [date, from, to],
  );
}

/** Open-task counts per day between two dates, for the calendar's dots. */
export async function openTaskCountsByDay(
  db: Db,
  from: LocalDate,
  to: LocalDate,
): Promise<Record<LocalDate, number>> {
  const rows = await db.all<{ due_date: LocalDate; n: number }>(
    `SELECT due_date, count(*) AS n FROM tasks
     WHERE deleted_at IS NULL AND completed_at IS NULL AND due_date BETWEEN ? AND ?
     GROUP BY due_date`,
    [from, to],
  );
  return Object.fromEntries(rows.map((r) => [r.due_date, r.n]));
}

/** Finished-task counts per day, matching `listDoneOn`: the due day and the day ticked off. */
export async function doneTaskCountsByDay(
  db: Db,
  from: LocalDate,
  to: LocalDate,
): Promise<Record<LocalDate, number>> {
  const rows = await db.all<{ due_date: LocalDate | null; completed_at: string }>(
    `SELECT due_date, completed_at FROM tasks
     WHERE deleted_at IS NULL AND completed_at IS NOT NULL
       AND (due_date BETWEEN ? AND ? OR (completed_at >= ? AND completed_at < ?))`,
    [from, to, localDateTimeToIso(from, '00:00'), localDateTimeToIso(addDays(to, 1), '00:00')],
  );
  const counts: Record<LocalDate, number> = {};
  for (const row of rows) {
    const days = new Set([row.due_date, toLocalDate(new Date(row.completed_at))]);
    for (const day of days) {
      if (day !== null && day >= from && day <= to) counts[day] = (counts[day] ?? 0) + 1;
    }
  }
  return counts;
}

export type TaskFilters = {
  text?: string;
  priority?: 0 | 1 | 2 | 3 | null;
  projectId?: string | null;
  status?: 'open' | 'done' | 'all';
};

export function searchTasks(db: Db, filters: TaskFilters): Promise<TaskListItem[]> {
  const where = ['t.deleted_at IS NULL'];
  const params: (string | number)[] = [];
  const text = filters.text?.trim();
  if (text) {
    // LIKE with escaped wildcards, so "50%" searches for "50%".
    const pattern = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(`(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\')`);
    params.push(pattern, pattern);
  }
  if (filters.priority !== undefined && filters.priority !== null) {
    where.push('t.priority = ?');
    params.push(filters.priority);
  }
  if (filters.projectId) {
    where.push('t.project_id = ?');
    params.push(filters.projectId);
  }
  if (filters.status === 'open') where.push('t.completed_at IS NULL');
  if (filters.status === 'done') where.push('t.completed_at IS NOT NULL');
  return db.all<TaskListItem>(
    `${LIST_SELECT} WHERE ${where.join(' AND ')}
     ORDER BY t.completed_at IS NOT NULL, t.due_date IS NULL, t.due_date, t.due_time, t.priority DESC LIMIT 200`,
    params,
  );
}

const toColumns = (data: TaskData) => ({
  title: data.title,
  description: data.description,
  due_date: data.due_date,
  due_time: data.due_time,
  priority: data.priority,
  project_id: data.project_id,
  recurrence: data.recurrence ? JSON.stringify(data.recurrence) : null,
});

/** A reminder chosen in the New task form. A bare time is a notification. */
export type NewReminder = Date | { at: Date; alert_style: AlertStyle };

/** Creates a task, with any reminders chosen in the form, in one step. */
export async function createTask(
  db: Db,
  data: TaskData,
  now = new Date(),
  reminders: readonly NewReminder[] = [],
): Promise<TaskRow> {
  const at = nowIso(now);
  const row: TaskRow = {
    id: newId(),
    ...toColumns(data),
    completed_at: null,
    position: now.getTime(),
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await db.transaction(async (tx) => {
    await saveAndQueue(tx, 'tasks', row, 'insert', now);
    for (const r of reminders) {
      const { at: fireAt, alert_style } =
        r instanceof Date ? { at: r, alert_style: 'notification' as const } : r;
      const reminder: ReminderRow = {
        id: newId(),
        task_id: row.id,
        fire_at: fireAt.toISOString(),
        alert_style,
        created_at: at,
        updated_at: at,
        deleted_at: null,
      };
      await saveAndQueue(tx, 'task_reminders', reminder, 'insert', now);
    }
  });
  return row;
}

export async function updateTask(
  db: Db,
  id: string,
  data: TaskData,
  now = new Date(),
): Promise<TaskRow> {
  return db.transaction(async (tx) => {
    const current = await requireTask(tx, id);
    const row: TaskRow = { ...current, ...toColumns(data), updated_at: nowIso(now) };
    await saveAndQueue(tx, 'tasks', row, 'update', now);
    await shiftReminders(tx, current, row, now);
    return row;
  });
}

/** A reminder as the edit form holds it: saved (with id) or new, and whether the person changed its time. */
export type ReminderDraft = {
  id: string | null;
  at: Date;
  touched: boolean;
  /** Left out: a saved reminder keeps its style, a new one is a notification. */
  alert_style?: AlertStyle;
};

/**
 * Saves the edit form in one step: the task's fields and its reminders, made
 * to match the form exactly (added, moved, removed). If the due date or time
 * changed, reminders the person didn't touch move with it.
 */
export async function saveTaskEdits(
  db: Db,
  id: string,
  data: TaskData,
  reminders: readonly ReminderDraft[],
  now = new Date(),
): Promise<TaskRow> {
  return db.transaction(async (tx) => {
    const current = await requireTask(tx, id);
    const at = nowIso(now);
    const row: TaskRow = { ...current, ...toColumns(data), updated_at: at };
    await saveAndQueue(tx, 'tasks', row, 'update', now);

    const from = dueMoment(current);
    const to = dueMoment(row);
    const shift = from !== null && to !== null ? to - from : 0;
    const existing = await tx.all<ReminderRow>(
      'SELECT * FROM task_reminders WHERE task_id = ? AND deleted_at IS NULL',
      [id],
    );
    const kept = new Set(reminders.map((r) => r.id).filter(Boolean));

    for (const r of existing) {
      if (!kept.has(r.id))
        await saveAndQueue(
          tx,
          'task_reminders',
          { ...r, deleted_at: at, updated_at: at },
          'delete',
          now,
        );
    }
    for (const draft of reminders) {
      const saved = draft.id ? existing.find((r) => r.id === draft.id) : undefined;
      if (!saved) {
        const fresh: ReminderRow = {
          id: newId(),
          task_id: id,
          fire_at: draft.at.toISOString(),
          alert_style: draft.alert_style ?? 'notification',
          created_at: at,
          updated_at: at,
          deleted_at: null,
        };
        await saveAndQueue(tx, 'task_reminders', fresh, 'insert', now);
        continue;
      }
      const fire_at = draft.touched
        ? draft.at.toISOString()
        : new Date(Date.parse(saved.fire_at) + shift).toISOString();
      const alert_style = draft.alert_style ?? saved.alert_style;
      if (fire_at !== saved.fire_at || alert_style !== saved.alert_style) {
        await saveAndQueue(
          tx,
          'task_reminders',
          { ...saved, fire_at, alert_style, updated_at: at },
          'update',
          now,
        );
      }
    }
    return row;
  });
}

/**
 * Marks a task done (or not done). Completing a repeating task keeps the done
 * one as history and creates the next occurrence, with fresh subtasks and the
 * reminders moved by the same number of days. Returns the new occurrence.
 */
export async function setTaskDone(
  db: Db,
  id: string,
  done: boolean,
  now = new Date(),
): Promise<{ task: TaskRow; next: TaskRow | null }> {
  return db.transaction(async (tx) => {
    const current = await requireTask(tx, id);
    const at = nowIso(now);
    if (done === (current.completed_at !== null)) return { task: current, next: null };

    const task: TaskRow = { ...current, completed_at: done ? at : null, updated_at: at };
    await saveAndQueue(tx, 'tasks', task, 'update', now);

    if (!done && current.recurrence && current.completed_at) {
      // Ticked by mistake: take back the occurrence that completing created
      // (same moment, same task, and neither it nor its steps or reminders touched since), so there's no duplicate.
      const created = await tx.get<{ id: string }>(
        `SELECT id FROM tasks WHERE deleted_at IS NULL AND completed_at IS NULL AND id != ?
           AND created_at = ? AND updated_at = created_at AND title = ? AND recurrence = ?
           AND NOT EXISTS (SELECT 1 FROM subtasks s WHERE s.task_id = tasks.id AND s.updated_at != s.created_at)
           AND NOT EXISTS (SELECT 1 FROM task_reminders r WHERE r.task_id = tasks.id AND r.updated_at != r.created_at)`,
        [current.id, current.completed_at, current.title, current.recurrence],
      );
      if (created) await softDeleteTask(tx, created.id, now);
    }

    const rule = done ? parseRecurrence(current.recurrence) : null;
    if (!rule || !current.due_date) return { task, next: null };

    const due = nextDue(rule, current.due_date, todayLocal(now));
    const next: TaskRow = {
      ...current,
      id: newId(),
      due_date: due,
      completed_at: null,
      position: now.getTime(),
      created_at: at,
      updated_at: at,
    };
    await saveAndQueue(tx, 'tasks', next, 'insert', now);

    const subtasks = await tx.all<SubtaskRow>(
      'SELECT * FROM subtasks WHERE task_id = ? AND deleted_at IS NULL ORDER BY position',
      [current.id],
    );
    for (const s of subtasks) {
      await saveAndQueue(
        tx,
        'subtasks',
        { ...s, id: newId(), task_id: next.id, done: 0, created_at: at, updated_at: at },
        'insert',
        now,
      );
    }

    const shiftMs = daysBetween(current.due_date, due) * 86_400_000;
    const reminders = await tx.all<ReminderRow>(
      'SELECT * FROM task_reminders WHERE task_id = ? AND deleted_at IS NULL',
      [current.id],
    );
    for (const r of reminders) {
      const fireAt = new Date(new Date(r.fire_at).getTime() + shiftMs).toISOString();
      await saveAndQueue(
        tx,
        'task_reminders',
        { ...r, id: newId(), task_id: next.id, fire_at: fireAt, created_at: at, updated_at: at },
        'insert',
        now,
      );
    }
    return { task, next };
  });
}

/** Soft-deletes a task with its subtasks and reminders. */
export async function deleteTask(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction((tx) => softDeleteTask(tx, id, now));
}

export async function softDeleteTask(tx: Db, id: string, now: Date): Promise<void> {
  const at = nowIso(now);
  const current = await requireTask(tx, id);
  await saveAndQueue(tx, 'tasks', { ...current, deleted_at: at, updated_at: at }, 'delete', now);
  for (const table of ['subtasks', 'task_reminders'] as const) {
    const rows = await tx.all<SubtaskRow | ReminderRow>(
      `SELECT * FROM ${table} WHERE task_id = ? AND deleted_at IS NULL`,
      [id],
    );
    for (const row of rows)
      await saveAndQueue(tx, table, { ...row, deleted_at: at, updated_at: at }, 'delete', now);
  }
}

/** A task's moment for moving reminders: its due date at its time (or 09:00 if all-day). */
const dueMoment = (t: Pick<TaskRow, 'due_date' | 'due_time'>) =>
  t.due_date ? Date.parse(localDateTimeToIso(t.due_date, t.due_time ?? '09:00')) : null;

/**
 * When a task's date or time changes, its reminders move by the same amount,
 * so "remind me an hour before" stays an hour before.
 */
async function shiftReminders(tx: Db, before: TaskRow, after: TaskRow, now: Date): Promise<void> {
  const from = dueMoment(before);
  const to = dueMoment(after);
  if (from === null || to === null || from === to) return;
  const at = nowIso(now);
  const reminders = await tx.all<ReminderRow>(
    'SELECT * FROM task_reminders WHERE task_id = ? AND deleted_at IS NULL',
    [after.id],
  );
  for (const r of reminders) {
    const fire_at = new Date(Date.parse(r.fire_at) + (to - from)).toISOString();
    await saveAndQueue(tx, 'task_reminders', { ...r, fire_at, updated_at: at }, 'update', now);
  }
}

async function requireTask(db: Db, id: string): Promise<TaskRow> {
  const task = await getTask(db, id);
  if (!task) throw new Error('That task no longer exists.');
  return task;
}
