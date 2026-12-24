import type { AlertStyle } from './alert-style';

/** iOS keeps at most 64 pending notifications per app; leave headroom. */
export const MAX_SCHEDULED = 60;

export const REMINDER_KINDS = ['task', 'habit', 'person', 'link'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export type DesiredReminder = {
  id: string;
  /** Tasks by default; a habit's daily reminder has kind 'habit', a birthday or date 'person';
   * a bill, debt or document 'link' (nothing to tick, a tap opens its page). */
  kind?: ReminderKind;
  /** The task's id; the habit's for 'habit'; the person's for 'person'; for 'link' the page, e.g. "bill/<id>". */
  task_id: string;
  /** For a habit: the local day (YYYY-MM-DD) this reminder is for. */
  day?: string;
  fire_at: string;
  title: string;
  /** The line under the title, e.g. "Due Fri 20 Dec, 15:00". */
  body?: string;
  /** 'alarm' rings until answered, where the phone allows it. Notification by default. */
  style?: AlertStyle;
};
export type ScheduledNotification = { identifier: string; signature: string | null };

/** What a scheduled notification must match; any change means reschedule. */
const signaturePrefix = (r: DesiredReminder) =>
  r.kind === 'habit'
    ? `habit:${r.day}:`
    : r.kind === 'person' || r.kind === 'link'
      ? `${r.kind}:`
      : '';

export const signatureOf = (r: DesiredReminder) =>
  `${signaturePrefix(r)}${r.task_id}|${r.fire_at}|${r.title}${r.body ? `|${r.body}` : ''}`;

/**
 * Compares the reminders that should be on the phone with what is scheduled,
 * and returns the difference. Pure: no phone APIs, so it can be tested fully.
 * Only future reminders count, nearest first, at most MAX_SCHEDULED; the rest
 * get scheduled later as these fire (this runs on every start and change).
 */
export function reconcile(
  desired: readonly DesiredReminder[],
  scheduled: readonly ScheduledNotification[],
  now: Date,
): { cancel: string[]; schedule: DesiredReminder[] } {
  const wanted = desired
    .filter((r) => Date.parse(r.fire_at) > now.getTime())
    .sort((a, b) => a.fire_at.localeCompare(b.fire_at))
    .slice(0, MAX_SCHEDULED);
  const wantedById = new Map(wanted.map((r) => [r.id, r]));
  const current = new Map(scheduled.map((s) => [s.identifier, s.signature]));

  const cancel = scheduled
    .filter((s) => {
      const want = wantedById.get(s.identifier);
      return !want || signatureOf(want) !== s.signature;
    })
    .map((s) => s.identifier);
  const schedule = wanted.filter((r) => current.get(r.id) !== signatureOf(r));
  return { cancel, schedule };
}
