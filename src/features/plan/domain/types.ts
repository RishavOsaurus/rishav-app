import type { AlertStyle } from '@/lib/notifications/alert-style';
import type { LocalDate, LocalTime } from '@/lib/time';

export type Priority = 0 | 1 | 2 | 3; // none, low, medium, high
/** Short names for the priority picker, which sits under a "Priority" heading. */
export const PRIORITY_SHORT: Record<Priority, string> = {
  0: 'None',
  1: 'Low',
  2: 'Medium',
  3: 'High',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  0: 'No priority',
  1: 'Low priority',
  2: 'Medium priority',
  3: 'High priority',
};

export type RecurrenceRule =
  | { kind: 'daily'; interval: number }
  | { kind: 'weekly'; interval: number; weekdays: readonly number[] } // 0 = Sunday … 6 = Saturday
  // calendar 'bs': steps Nepali months, keeping the Nepali day. Absent = AD.
  | { kind: 'monthly'; interval: number; calendar?: 'bs' }
  | { kind: 'yearly'; interval: number; calendar?: 'bs' };

export type ProjectStatus = 'active' | 'on_hold' | 'done' | 'archived';

/** Row shapes, as stored locally and in Supabase (minus user_id). */
export type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  start_date: LocalDate | null;
  target_date: LocalDate | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type TaskRow = {
  id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  due_date: LocalDate | null;
  due_time: LocalTime | null;
  priority: Priority;
  recurrence: string | null; // JSON RecurrenceRule
  completed_at: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SubtaskRow = {
  id: string;
  task_id: string;
  title: string;
  done: 0 | 1;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ReminderRow = {
  id: string;
  task_id: string;
  fire_at: string; // UTC ISO
  alert_style: AlertStyle;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** A task as screens show it: with its subtask counts. */
export type TaskListItem = TaskRow & {
  subtasks_done: number;
  subtasks_total: number;
  project_name: string | null;
};
