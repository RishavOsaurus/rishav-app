import type { Db } from '@/lib/db/database';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { addDays, localDateTimeToIso, todayLocal, type LocalDate } from '@/lib/time';

import { isDone, isPaused, isScheduled, weekStart } from '../domain/schedule';
import type { HabitRow, HabitRules } from '../domain/types';
import { allLogs, logsOf } from './habit-logs-repo';
import { getHabit, rulesOf } from './habits-repo';

/** How many days ahead habit reminders are scheduled (refreshed every time the app opens). */
export const HABIT_REMINDER_DAYS = 7;

const weekDone = (rules: HabitRules, logs: ReadonlyMap<LocalDate, number>, day: LocalDate) => {
  let done = 0;
  const monday = weekStart(day);
  for (let i = 0; i < 7; i++) {
    if (isDone(logs.get(addDays(monday, i)) ?? 0, rules.target)) done += 1;
  }
  return done;
};

/**
 * The habit reminders that should be on the phone: one per due day for the
 * next week, at the habit's reminder time. Skipped: days already done, paused
 * days, archived habits, and per-week habits whose week's number is reached.
 * Pure apart from reading the database, so it's tested against real SQLite.
 */
export async function listHabitReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  const habits = await db.all<HabitRow>(
    'SELECT * FROM habits WHERE deleted_at IS NULL AND archived_at IS NULL AND reminder_time IS NOT NULL',
  );
  if (habits.length === 0) return [];
  const logs = await allLogs(db);
  const today = todayLocal(now);
  const out: DesiredReminder[] = [];

  for (const habit of habits) {
    const rules = rulesOf(habit);
    const days = logs.get(habit.id) ?? new Map<LocalDate, number>();
    const counted = habit.target > 1;
    for (let i = 0; i < HABIT_REMINDER_DAYS; i++) {
      const day = addDays(today, i);
      if (isPaused(rules.pauses, day) || !isScheduled(rules.schedule, day)) continue;
      if (isDone(days.get(day) ?? 0, rules.target)) continue;
      if (
        rules.schedule.kind === 'per_week' &&
        weekDone(rules, days, day) >= rules.schedule.times
      ) {
        continue;
      }
      const fireAt = localDateTimeToIso(day, habit.reminder_time!);
      if (Date.parse(fireAt) <= now.getTime()) continue;
      out.push({
        id: `habit-${habit.id}-${day}`,
        kind: 'habit',
        task_id: habit.id,
        day,
        fire_at: fireAt,
        title: habit.name,
        style: habit.alert_style,
        body: counted
          ? `Aim: ${habit.target}${habit.unit ? ` ${habit.unit}` : ''} today`
          : 'Tick it off when it’s done.',
      });
    }
  }
  return out;
}

/** Whether a habit alarm that went off is still wanted: not done that day, paused or archived. */
export async function isHabitAlarmLive(db: Db, habitId: string, day: LocalDate): Promise<boolean> {
  const habit = await getHabit(db, habitId);
  if (!habit || habit.archived_at || !habit.reminder_time || habit.alert_style !== 'alarm') {
    return false;
  }
  const rules = rulesOf(habit);
  if (isPaused(rules.pauses, day)) return false;
  return !isDone((await logsOf(db, habitId)).get(day) ?? 0, rules.target);
}
