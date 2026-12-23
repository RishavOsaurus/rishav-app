import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso, toLocalDate, type LocalDate } from '@/lib/time';

import { parsePauses, parseSchedule } from '../domain/schedule';
import type { HabitData } from '../domain/schema';
import type { HabitLogRow, HabitRow, HabitRules, Pause, ResolutionHabitRow } from '../domain/types';

/**
 * The rules the streak and stats functions need, from a stored habit. The
 * habit starts on the day it was created, or on an earlier day that was
 * ticked (back-filled), so those days count too.
 */
export function rulesOf(habit: HabitRow, logs?: ReadonlyMap<LocalDate, number>): HabitRules {
  let start = toLocalDate(new Date(habit.created_at));
  for (const [day, count] of logs ?? []) if (count > 0 && day < start) start = day;
  return {
    schedule: parseSchedule(habit.schedule),
    pauses: parsePauses(habit.pauses),
    target: habit.target,
    start,
  };
}

/** True while the habit is paused (it has a pause that hasn't ended). */
export const isPausedNow = (habit: HabitRow): boolean =>
  parsePauses(habit.pauses).some((p) => p.to === null);

export function listHabits(db: Db): Promise<HabitRow[]> {
  return db.all<HabitRow>(
    'SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY position, created_at',
  );
}

export function getHabit(db: Db, id: string): Promise<HabitRow | null> {
  return db.get<HabitRow>('SELECT * FROM habits WHERE id = ? AND deleted_at IS NULL', [id]);
}

const columns = (data: HabitData) => ({
  name: data.name,
  description: data.description,
  target: data.target,
  unit: data.unit,
  schedule: JSON.stringify(data.schedule),
  reminder_time: data.reminder_time,
  alert_style: data.alert_style,
});

export async function createHabit(db: Db, data: HabitData, now = new Date()): Promise<HabitRow> {
  return db.transaction(async (tx) => {
    const last = await tx.get<{ p: number | null }>(
      'SELECT max(position) AS p FROM habits WHERE deleted_at IS NULL',
    );
    const at = nowIso(now);
    const row: HabitRow = {
      id: newId(),
      ...columns(data),
      pauses: '[]',
      archived_at: null,
      position: (last?.p ?? 0) + 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'habits', row, 'insert', now);
    return row;
  });
}

async function change(
  db: Db,
  id: string,
  patch: (h: HabitRow) => Partial<HabitRow>,
  now: Date,
): Promise<HabitRow> {
  return db.transaction(async (tx) => {
    const current = await tx.get<HabitRow>(
      'SELECT * FROM habits WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That habit no longer exists.');
    const row: HabitRow = { ...current, ...patch(current), updated_at: nowIso(now) };
    await saveAndQueue(tx, 'habits', row, 'update', now);
    return row;
  });
}

export const updateHabit = (db: Db, id: string, data: HabitData, now = new Date()) =>
  change(db, id, () => columns(data), now);

/** Pauses from today. Days while paused neither count nor break a streak. */
export const pauseHabit = (db: Db, id: string, today: LocalDate, now = new Date()) =>
  change(
    db,
    id,
    (h) => {
      const pauses = parsePauses(h.pauses);
      if (pauses.some((p) => p.to === null)) return {};
      return { pauses: JSON.stringify([...pauses, { from: today, to: null }]) };
    },
    now,
  );

/** Resumes from today. A pause started and ended on the same day leaves no trace. */
export const resumeHabit = (db: Db, id: string, today: LocalDate, now = new Date()) =>
  change(
    db,
    id,
    (h) => {
      const pauses: Pause[] = parsePauses(h.pauses)
        .map((p) => (p.to === null ? { ...p, to: today } : p))
        .filter((p) => p.to === null || p.from < p.to);
      return { pauses: JSON.stringify(pauses) };
    },
    now,
  );

export const setHabitArchived = (db: Db, id: string, archived: boolean, now = new Date()) =>
  change(db, id, () => ({ archived_at: archived ? nowIso(now) : null }), now);

/** Deletes a habit with its logs and its links to resolutions. */
export async function deleteHabit(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const at = nowIso(now);
    const habit = await tx.get<HabitRow>(
      'SELECT * FROM habits WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!habit) return;
    const logs = await tx.all<HabitLogRow>(
      'SELECT * FROM habit_logs WHERE habit_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const log of logs) {
      await saveAndQueue(
        tx,
        'habit_logs',
        { ...log, deleted_at: at, updated_at: at },
        'delete',
        now,
      );
    }
    const links = await tx.all<ResolutionHabitRow>(
      'SELECT * FROM resolution_habits WHERE habit_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const link of links) {
      await saveAndQueue(
        tx,
        'resolution_habits',
        { ...link, deleted_at: at, updated_at: at },
        'delete',
        now,
      );
    }
    await saveAndQueue(tx, 'habits', { ...habit, deleted_at: at, updated_at: at }, 'delete', now);
  });
}
