import { SNOOZE_MINUTES } from '@/lib/notifications/snooze';

import { alarmModule } from './native';
import { readPhoneAlarms, setPhoneAlarm } from './phone';
import type { AlarmInfo } from './plan';

let queue: Promise<void> = Promise.resolve();

/**
 * Hands each "Done" pressed on an alarm to `onDone`, once, oldest first, and
 * makes sure each "Snooze" rings again. The reminder's own time never moves, or
 * a repeating task would drift later with every snooze. Presses
 * are kept by the phone, so ones made while the app was closed arrive here on
 * the next start. Calls run one after another, never at the same time.
 */
export function handleAlarmAnswers(
  onDone: (info: AlarmInfo) => Promise<void>,
  now: () => Date = () => new Date(),
): Promise<void> {
  const run = queue.then(() => handleAll(onDone, now));
  queue = run.catch(() => {});
  return run;
}

async function handleAll(onDone: (info: AlarmInfo) => Promise<void>, now: () => Date) {
  const alarms = alarmModule();
  if (!alarms) return;
  const presses = [...(await alarms.getPendingAlarmActionsAsync())].sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  if (presses.length === 0) return;
  const byId = new Map((await readPhoneAlarms(alarms)).map((a) => [a.alarmId, a]));

  for (const press of presses) {
    // Forgotten first: doing it twice (a repeating task) is worse than not at all.
    await alarms.clearPendingAlarmActionsAsync([press.id]);
    const info = byId.get(press.alarmId)?.info;
    if (!info) continue;
    if (press.action === 'nativeStop') {
      await alarms.cancelAlarmAsync(press.alarmId);
      await onDone(info);
      continue;
    }
    const native = (press as { snoozedUntil?: number }).snoozedUntil;
    const until = native ?? press.timestamp + SNOOZE_MINUTES * 60_000;
    // The phone normally sets the next ring itself; if it couldn't, the app does.
    if (native === undefined && until > now().getTime()) await setPhoneAlarm(alarms, info, until);
  }
}

/** Calls back when a button is pressed while the app is running. */
export function onAlarmAnswer(listener: () => void): () => void {
  const subscription = alarmModule()?.addListener('onAlarmAction', listener);
  return () => subscription?.remove();
}
