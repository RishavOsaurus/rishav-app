import { yearRange } from '@/lib/calendar/month';
import type { CalendarKind } from '@/lib/calendar/preference';
import type { Db } from '@/lib/db/database';
import { fromParts, toLocalDate, type LocalDate } from '@/lib/time';

import { goalProgress, resolutionProgress } from '../domain/progress';
import { completionRate } from '../domain/stats';
import { streaks } from '../domain/streaks';
import type { GoalRow, HabitRow } from '../domain/types';
import { allLogs } from './habit-logs-repo';
import { getGoal, type GoalListItem } from './goals-repo';
import { listHabits, rulesOf } from './habits-repo';
import { listResolutions, type ResolutionItem } from './resolutions-repo';

export type HabitYear = {
  habit: HabitRow;
  rate: number | null;
  best: number;
  unit: 'days' | 'weeks';
};

export type YearReview = {
  year: number;
  resolutions: (ResolutionItem & { progress: number | null })[];
  achieved: GoalRow[];
  dropped: GoalRow[];
  habits: HabitYear[];
};

/** A habit's completion rate and best streak within one year (up to today). */
export function habitYear(
  habit: HabitRow,
  logs: ReadonlyMap<LocalDate, number>,
  year: number,
  today: LocalDate,
  range = { from: fromParts(year, 1, 1), to: fromParts(year, 12, 31) },
): HabitYear {
  const { from, to } = range;
  const rules = rulesOf(habit, logs);
  const rate = completionRate(rules, logs, from, to, today);
  const inYear = { ...rules, start: rules.start > from ? rules.start : from };
  const end = today < to ? today : to;
  const streak =
    inYear.start <= end ? streaks(inYear, logs, end) : { best: 0, unit: 'days' as const };
  return {
    habit,
    rate,
    best: streak.best,
    unit: rules.schedule.kind === 'per_week' ? 'weeks' : 'days',
  };
}

/**
 * Everything the year review shows, read in one go. A Nepali year covers its
 * own AD days (1 Baisakh to the end of Chaitra).
 */
export async function yearReview(
  db: Db,
  year: number,
  today: LocalDate,
  calendar: CalendarKind = 'ad',
): Promise<YearReview> {
  const range = yearRange(year, calendar) ?? yearRange(year, 'ad')!;
  const [resolutions, finished, habits, logs] = await Promise.all([
    listResolutions(db, year, calendar),
    db.all<GoalRow>(
      "SELECT * FROM goals WHERE deleted_at IS NULL AND status != 'active' AND finished_at IS NOT NULL",
    ),
    listHabits(db),
    allLogs(db),
  ]);
  const inRange = (day: LocalDate) => day >= range.from && day <= range.to;
  const inYear = finished.filter((g) => inRange(toLocalDate(new Date(g.finished_at!))));
  const habitYears = habits
    // Habits that existed during the year, once the year has begun.
    .filter((h) => range.from <= today && toLocalDate(new Date(h.created_at)) <= range.to)
    .map((h) => habitYear(h, logs.get(h.id) ?? new Map(), year, today, range));
  const rateOf = new Map(habitYears.map((h) => [h.habit.id, h.rate]));

  const withProgress = await Promise.all(
    resolutions.map(async (r) => {
      const goal: GoalListItem | null = r.goal_id ? await getGoal(db, r.goal_id) : null;
      const goalPart = goal
        ? goalProgress(goal, { done: goal.milestones_done, total: goal.milestones_total })
        : null;
      return {
        ...r,
        progress: resolutionProgress(
          goalPart,
          r.habit_ids.map((id) => rateOf.get(id) ?? null),
        ),
      };
    }),
  );

  return {
    year,
    resolutions: withProgress,
    achieved: inYear.filter((g) => g.status === 'achieved'),
    dropped: inYear.filter((g) => g.status === 'dropped'),
    habits: habitYears,
  };
}
