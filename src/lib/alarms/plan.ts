import type { DesiredReminder, ReminderKind } from '@/lib/notifications/reconcile';

import { alarmIdFor } from './alarm-id';

/** The iPhone has an unpublished limit on alarms; the soonest ones are set, the rest follow. */
export const MAX_ALARMS = 20;
/** An alarm nobody answered is forgotten after a day. */
const KEEP_FIRED_MS = 24 * 60 * 60_000;

/** What an alarm carries, so it can be recognised and answered later. */
export type AlarmInfo = {
  reminderId: string;
  kind: ReminderKind;
  /** The task's, habit's or person's id, or a link's page. */
  targetId: string;
  /** For a habit: the day it's for. */
  day?: string;
  /** When it was first meant to ring. */
  fireAt: string;
  title: string;
};

export type PhoneAlarm = {
  alarmId: string;
  /** Null for an alarm this app didn't set for a reminder (it is removed). */
  info: AlarmInfo | null;
  /** When it rings again, once snoozed. */
  snoozedUntil: number | null;
};

export const infoOf = (r: DesiredReminder): AlarmInfo => ({
  reminderId: r.id,
  kind: r.kind ?? 'task',
  targetId: r.task_id,
  ...(r.day ? { day: r.day } : {}),
  fireAt: r.fire_at,
  title: r.title,
});

/**
 * Compares the alarms that should be on the phone with the ones that are.
 * Pure. An alarm that has already gone off (ringing now, or snoozed) is no
 * longer among the wanted reminders; it's kept while `isLive` says its task,
 * habit or date still needs it, and removed as soon as it doesn't.
 */
export function planAlarms(
  wanted: readonly DesiredReminder[],
  onPhone: readonly PhoneAlarm[],
  isLive: (info: AlarmInfo) => boolean,
  now: Date,
): { cancel: string[]; schedule: DesiredReminder[]; keep: DesiredReminder[] } {
  const chosen = wanted
    .filter((r) => Date.parse(r.fire_at) > now.getTime())
    .sort((a, b) => a.fire_at.localeCompare(b.fire_at))
    .slice(0, MAX_ALARMS);
  const byId = new Map(chosen.map((r) => [alarmIdFor(r.id), r]));
  const cancel: string[] = [];
  const kept = new Set<string>();

  for (const alarm of onPhone) {
    const { info } = alarm;
    const want = byId.get(alarm.alarmId);
    if (info && want) {
      const same = Date.parse(info.fireAt) === Date.parse(want.fire_at);
      if (same && info.title === want.title && info.targetId === want.task_id) {
        kept.add(alarm.alarmId);
        continue;
      }
    } else if (info) {
      const first = Date.parse(info.fireAt);
      const at = alarm.snoozedUntil ?? first;
      const fired = first <= now.getTime() || alarm.snoozedUntil !== null;
      if (fired && now.getTime() - at < KEEP_FIRED_MS && isLive(info)) continue;
    }
    cancel.push(alarm.alarmId);
  }
  return {
    cancel,
    schedule: chosen.filter((r) => !kept.has(alarmIdFor(r.id))),
    keep: chosen.filter((r) => kept.has(alarmIdFor(r.id))),
  };
}
