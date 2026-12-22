import { addDays, localDateTimeToIso, todayLocal } from '@/lib/time';

import type { TaskRow } from './types';

export type ReminderPreset = { label: string; at: Date };

/**
 * Quick reminder choices for a task, based on when it's due. Only future
 * times are offered; "Pick a time" in the UI covers everything else.
 */
export function reminderPresets(
  task: Pick<TaskRow, 'due_date' | 'due_time'>,
  now: Date,
): ReminderPreset[] {
  const at = (date: string, time: string) => new Date(localDateTimeToIso(date, time));
  const presets: ReminderPreset[] = [];
  if (task.due_date && task.due_time) {
    const due = at(task.due_date, task.due_time).getTime();
    presets.push(
      { label: 'At due time', at: new Date(due) },
      { label: '10 min before', at: new Date(due - 10 * 60_000) },
      { label: '1 hour before', at: new Date(due - 60 * 60_000) },
      { label: '1 day before', at: new Date(due - 24 * 60 * 60_000) },
    );
  } else if (task.due_date) {
    presets.push(
      { label: 'Morning of (9:00)', at: at(task.due_date, '09:00') },
      { label: 'Day before (18:00)', at: at(addDays(task.due_date, -1), '18:00') },
    );
  } else {
    presets.push(
      { label: 'In 1 hour', at: new Date(now.getTime() + 60 * 60_000) },
      { label: 'Tomorrow 9:00', at: at(addDays(todayLocal(now), 1), '09:00') },
    );
  }
  const future = presets.filter((p) => p.at.getTime() > now.getTime());
  // Everything relative to the due date has passed (e.g. due today, all-day, after 9:00).
  if (future.length === 0)
    future.push({ label: 'In 1 hour', at: new Date(now.getTime() + 60 * 60_000) });
  return future;
}

/** Where a custom reminder starts before the person adjusts it: the first quick choice. */
export function defaultReminderTime(task: Pick<TaskRow, 'due_date' | 'due_time'>, now: Date): Date {
  return reminderPresets(task, now)[0].at;
}
