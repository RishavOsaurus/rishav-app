import type { CalendarKind } from '@/lib/calendar/preference';
import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import type { LocalDate } from '@/lib/time';

import { getGoal, listGoals } from '../data/goals-repo';
import { allLogs, logsOf } from '../data/habit-logs-repo';
import { getHabit, listHabits } from '../data/habits-repo';
import { listMilestones } from '../data/milestones-repo';
import { getResolution, listResolutions } from '../data/resolutions-repo';
import { yearReview } from '../data/year-review';

// Every query sits under ['plan', 'growth', …], so usePlanWrite refreshes them too.
export const useHabitsOverview = () =>
  usePlanQuery(['growth', 'habits'], async (db) => {
    const [habits, logs] = await Promise.all([listHabits(db), allLogs(db)]);
    return { habits, logs };
  });
export const useHabit = (id: string) =>
  usePlanQuery(['growth', 'habit', id], (db) => getHabit(db, id));
export const useHabitLogs = (id: string) =>
  usePlanQuery(['growth', 'habit-logs', id], (db) => logsOf(db, id));
export const useGoals = (status: 'active' | 'finished' = 'active') =>
  usePlanQuery(['growth', 'goals', status], (db) => listGoals(db, status));
export const useGoal = (id: string) =>
  usePlanQuery(['growth', 'goal', id], (db) => getGoal(db, id));
export const useMilestones = (goalId: string) =>
  usePlanQuery(['growth', 'milestones', goalId], (db) => listMilestones(db, goalId));
export const useResolutions = (year: number) =>
  usePlanQuery(['growth', 'resolutions', year], (db) => listResolutions(db, year));
export const useResolution = (id: string) =>
  usePlanQuery(['growth', 'resolution', id], (db) => getResolution(db, id));
export const useYearReview = (year: number, today: LocalDate, calendar: CalendarKind = 'ad') =>
  usePlanQuery(['growth', 'review', calendar, year, today], (db) =>
    yearReview(db, year, today, calendar),
  );
