import { adToBs } from '@/lib/calendar/bs';
import type { CalendarKind } from '@/lib/calendar/preference';
import type { GoalRow } from './types';

export type MilestoneCount = { done: number; total: number };

/**
 * A goal's progress from 0 to 1: its milestones (done of total), its number
 * (current of target, capped at 1), or the average of both. Null when it has
 * neither, so the goal only shows its status.
 */
export function goalProgress(
  goal: Pick<GoalRow, 'target_count' | 'current_count'>,
  milestones: MilestoneCount,
): number | null {
  const parts: number[] = [];
  if (milestones.total > 0)
    parts.push(Math.min(milestones.done, milestones.total) / milestones.total);
  if (goal.target_count !== null && goal.target_count > 0) {
    parts.push(Math.min(Math.max(goal.current_count, 0), goal.target_count) / goal.target_count);
  }
  return parts.length === 0 ? null : parts.reduce((a, b) => a + b, 0) / parts.length;
}

/** "3 of 12 books", "2 of 5 steps", or both joined with " · ". */
export function goalProgressLabel(
  goal: Pick<GoalRow, 'target_count' | 'current_count' | 'unit'>,
  milestones: MilestoneCount,
): string | null {
  const bits: string[] = [];
  if (goal.target_count !== null && goal.target_count > 0) {
    bits.push(`${goal.current_count} of ${goal.target_count}${goal.unit ? ` ${goal.unit}` : ''}`);
  }
  if (milestones.total > 0) {
    bits.push(
      `${milestones.done} of ${milestones.total} ${milestones.total === 1 ? 'step' : 'steps'}`,
    );
  }
  return bits.length === 0 ? null : bits.join(' · ');
}

/**
 * A resolution's progress: the average of its goal's progress and its habits'
 * average completion rate (each half counts once). Linked items with nothing
 * to measure yet are left out; with nothing measurable, null.
 */
export function resolutionProgress(
  goal: number | null,
  habitRates: readonly (number | null)[],
): number | null {
  const rates = habitRates.filter((r): r is number => r !== null);
  const parts: number[] = [];
  if (goal !== null) parts.push(goal);
  if (rates.length > 0) parts.push(rates.reduce((a, b) => a + b, 0) / rates.length);
  return parts.length === 0 ? null : parts.reduce((a, b) => a + b, 0) / parts.length;
}

/**
 * The goal period for a timeframe on a given day: "2026-12", "2026" or null,
 * or the Nepali month or year ("2083-09", "2083") for a BS goal.
 */
export function periodFor(
  timeframe: GoalRow['timeframe'],
  today: string,
  calendar: CalendarKind = 'ad',
): string | null {
  const bs = calendar === 'bs' ? adToBs(today) : null;
  const ym = bs ? `${bs.year}-${String(bs.month).padStart(2, '0')}` : today.slice(0, 7);
  if (timeframe === 'month') return ym;
  if (timeframe === 'year') return ym.slice(0, 4);
  return null;
}
