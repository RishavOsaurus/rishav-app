import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import type { LocalDate } from '@/lib/time';

import { stepCount, toggleDay } from '../data/habit-logs-repo';
import type { HabitRow } from '../domain/types';

type Target = Pick<HabitRow, 'id' | 'target'>;

/** Tick a day done or not, and step a counted habit up or down. */
export function useHabitActions(today: LocalDate) {
  const toggle = usePlanWrite((db, a: { habit: Target; day: LocalDate }) =>
    toggleDay(db, a.habit, a.day, today),
  );
  const step = usePlanWrite((db, a: { habit: Target; delta: 1 | -1 }) =>
    stepCount(db, a.habit.id, today, a.delta, today),
  );
  return {
    toggle: (habit: Target, day: LocalDate = today) => toggle.mutate({ habit, day }),
    step: (habit: Target, delta: 1 | -1) => step.mutate({ habit, delta }),
  };
}
