import type { CalendarKind } from '@/lib/calendar/preference';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import type { LocalDate, LocalTime } from '@/lib/time';

/** When a habit is due. Weekdays use 0 = Sunday … 6 = Saturday, like the rest of the app. */
export type HabitSchedule =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: readonly number[] }
  | { kind: 'per_week'; times: number };

/** A paused stretch: from `from` (included) until `to` (the day it resumed, not included); open while paused. */
export type Pause = { from: LocalDate; to: LocalDate | null };

/** A habit row as stored (local and cloud have the same columns, minus the cloud's user_id). */
export type HabitRow = {
  id: string;
  name: string;
  description: string | null;
  /** 1 = a simple tick; 2–999 = a number to reach each day. */
  target: number;
  unit: string | null;
  schedule: string; // JSON HabitSchedule
  reminder_time: LocalTime | null;
  alert_style: AlertStyle;
  pauses: string; // JSON Pause[]
  archived_at: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type HabitLogRow = {
  id: string;
  habit_id: string;
  day: LocalDate;
  count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** What the streak and stats rules need to know about a habit. */
export type HabitRules = {
  schedule: HabitSchedule;
  pauses: readonly Pause[];
  target: number;
  /** The first day the habit existed; earlier days are never "missed". */
  start: LocalDate;
};

/** Each day's count, by day. Days with no entry count as 0. */
export type DayCounts = ReadonlyMap<LocalDate, number>;

export type GoalTimeframe = 'month' | 'year' | 'long';
export type GoalStatus = 'active' | 'achieved' | 'dropped';

export type GoalRow = {
  id: string;
  /** The calendar its month or year period is in. */
  calendar: CalendarKind;
  title: string;
  description: string | null;
  timeframe: GoalTimeframe;
  /** "2026-12" for a month goal, "2026" for a year goal, null for long term. */
  period: string | null;
  start_date: LocalDate | null;
  target_date: LocalDate | null;
  target_count: number | null;
  current_count: number;
  unit: string | null;
  status: GoalStatus;
  finished_at: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type MilestoneRow = {
  id: string;
  goal_id: string;
  title: string;
  done: 0 | 1;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ResolutionStatus = 'open' | 'kept' | 'not_kept';

export type ResolutionRow = {
  id: string;
  /** A year in `calendar` (2083 for a Nepali-year resolution). */
  year: number;
  calendar: CalendarKind;
  title: string;
  description: string | null;
  goal_id: string | null;
  status: ResolutionStatus;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ResolutionHabitRow = {
  id: string;
  resolution_id: string;
  habit_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export const TIMEFRAME_LABELS: Record<GoalTimeframe, string> = {
  month: 'This month',
  year: 'This year',
  long: 'Long term',
};

export const RESOLUTION_STATUS_LABELS: Record<ResolutionStatus, string> = {
  open: 'In progress',
  kept: 'Kept',
  not_kept: 'Not kept',
};
