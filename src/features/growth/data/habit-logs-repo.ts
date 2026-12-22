import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso, type LocalDate } from '@/lib/time';

import { canLog } from '../domain/log-window';
import { isDone } from '../domain/schedule';
import type { HabitLogRow, HabitRow } from '../domain/types';

/** Every logged day of every habit, as habit id → (day → count). */
export async function allLogs(db: Db): Promise<Map<string, Map<LocalDate, number>>> {
  const rows = await db.all<Pick<HabitLogRow, 'habit_id' | 'day' | 'count'>>(
    'SELECT habit_id, day, count FROM habit_logs WHERE deleted_at IS NULL AND count > 0',
  );
  const byHabit = new Map<string, Map<LocalDate, number>>();
  for (const r of rows) {
    const days = byHabit.get(r.habit_id) ?? new Map<LocalDate, number>();
    days.set(r.day, r.count);
    byHabit.set(r.habit_id, days);
  }
  return byHabit;
}

/** One habit's logged days, day → count. */
export async function logsOf(db: Db, habitId: string): Promise<Map<LocalDate, number>> {
  const rows = await db.all<Pick<HabitLogRow, 'day' | 'count'>>(
    'SELECT day, count FROM habit_logs WHERE habit_id = ? AND deleted_at IS NULL AND count > 0',
    [habitId],
  );
  return new Map(rows.map((r) => [r.day, r.count]));
}

/**
 * Changes a habit's count for a day (today or up to 7 days back) in one
 * transaction: the current count is read and the new one written together,
 * so quick taps never overwrite each other. One row per habit per day;
 * un-ticking sets it to 0 rather than deleting it.
 */
async function writeCount(
  db: Db,
  habitId: string,
  day: LocalDate,
  next: (current: number, target: number) => number,
  today: LocalDate,
  now: Date,
): Promise<HabitLogRow> {
  if (!canLog(day, today)) {
    throw new Error('You can only tick today or the last 7 days.');
  }
  return db.transaction(async (tx) => {
    const habit = await tx.get<Pick<HabitRow, 'id' | 'target'>>(
      'SELECT id, target FROM habits WHERE id = ? AND deleted_at IS NULL',
      [habitId],
    );
    if (!habit) throw new Error('That habit no longer exists.');
    const at = nowIso(now);
    const current = await tx.get<HabitLogRow>(
      'SELECT * FROM habit_logs WHERE habit_id = ? AND day = ?',
      [habitId, day],
    );
    const before = current && current.deleted_at === null ? current.count : 0;
    const value = Math.max(0, Math.min(Math.round(next(before, habit.target)), 9999));
    const row: HabitLogRow = current
      ? { ...current, count: value, deleted_at: null, updated_at: at }
      : {
          id: newId(),
          habit_id: habitId,
          day,
          count: value,
          created_at: at,
          updated_at: at,
          deleted_at: null,
        };
    await saveAndQueue(tx, 'habit_logs', row, current ? 'update' : 'insert', now);
    return row;
  });
}

/** Sets a day's count, never below 0. */
export const setCount = (
  db: Db,
  habitId: string,
  day: LocalDate,
  count: number,
  today: LocalDate,
  now = new Date(),
) => writeCount(db, habitId, day, () => count, today, now);

/** Adds (or takes away) from a day's count, never below 0. */
export const stepCount = (
  db: Db,
  habitId: string,
  day: LocalDate,
  delta: number,
  today: LocalDate,
  now = new Date(),
) => writeCount(db, habitId, day, (current) => current + delta, today, now);

/** Ticks a day done (count = target), or un-ticks it if it was done. */
export const toggleDay = (
  db: Db,
  habit: Pick<HabitRow, 'id' | 'target'>,
  day: LocalDate,
  today: LocalDate,
  now = new Date(),
) =>
  writeCount(
    db,
    habit.id,
    day,
    (current, target) => (isDone(current, target) ? 0 : target),
    today,
    now,
  );
