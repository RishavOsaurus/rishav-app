import type { DesiredReminder } from '@/lib/notifications/reconcile';

import { alarmModule } from './native';
import { alarmAccess } from './permission';
import { readPhoneAlarms, setPhoneAlarm } from './phone';
import { infoOf, planAlarms, type AlarmInfo } from './plan';

export type IsLive = (info: AlarmInfo) => Promise<boolean>;

/**
 * Makes the phone's alarms match the reminders set to ring. Returns the ids
 * of the reminders that really have an alarm; the caller sends the others as
 * notifications, so a reminder is never lost and never arrives twice.
 */
export async function syncAlarms(
  wanted: readonly DesiredReminder[],
  isLive: IsLive,
  now: Date,
): Promise<Set<string>> {
  const alarms = alarmModule();
  if (!alarms || (await alarmAccess()) !== 'granted') return new Set();

  const onPhone = await readPhoneAlarms(alarms);
  const live = new Set<string>();
  for (const { info } of onPhone) {
    if (info && (await isLive(info))) live.add(info.reminderId);
  }
  const plan = planAlarms(wanted, onPhone, (info) => live.has(info.reminderId), now);

  // Cancelling forgets a button press that hasn't been handled yet, so an
  // alarm with one waits for the next run.
  const unanswered = new Set((await alarms.getPendingAlarmActionsAsync()).map((a) => a.alarmId));
  for (const id of plan.cancel) if (!unanswered.has(id)) await alarms.cancelAlarmAsync(id);

  const set = new Set(plan.keep.map((r) => r.id));
  for (const r of plan.schedule) {
    try {
      await setPhoneAlarm(alarms, infoOf(r));
      set.add(r.id);
    } catch (error) {
      if (__DEV__) console.warn('[alarms] could not set one, using a notification', error);
    }
  }
  return set;
}
