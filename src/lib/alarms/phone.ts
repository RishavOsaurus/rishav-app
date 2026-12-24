import { REMINDER_KINDS } from '@/lib/notifications/reconcile';
import { SNOOZE_MINUTES } from '@/lib/notifications/snooze';

import { alarmIdFor } from './alarm-id';
import type { AlarmModule } from './native';
import type { AlarmInfo, PhoneAlarm } from './plan';

type Stored = Awaited<ReturnType<AlarmModule['getScheduledAlarmsAsync']>>[number] & {
  /** Added by our patch when Snooze is pressed (patches/react-native-alarm-scheduler). */
  snoozedUntil?: number;
};

const KINDS: readonly string[] = REMINDER_KINDS;

function readInfo(metadata: Stored['metadata']): AlarmInfo | null {
  const { reminderId, kind, targetId, day, fireAt, title } = metadata ?? {};
  if (
    typeof reminderId !== 'string' ||
    typeof targetId !== 'string' ||
    typeof fireAt !== 'string' ||
    typeof kind !== 'string' ||
    !KINDS.includes(kind)
  ) {
    return null;
  }
  return {
    reminderId,
    kind: kind as AlarmInfo['kind'],
    targetId,
    ...(typeof day === 'string' ? { day } : {}),
    fireAt,
    title: typeof title === 'string' ? title : '',
  };
}

/** The alarms this app has on the phone, including snoozed and still ringing ones. */
export async function readPhoneAlarms(alarms: AlarmModule): Promise<PhoneAlarm[]> {
  return ((await alarms.getScheduledAlarmsAsync()) as Stored[]).map((a) => {
    const until = a.snoozedUntil ?? a.metadata?.snoozedUntil;
    return {
      alarmId: a.id,
      info: readInfo(a.metadata),
      snoozedUntil: typeof until === 'number' ? until : null,
    };
  });
}

/** Sets one alarm: "Done" opens the app, "Snooze" rings again without it. */
export async function setPhoneAlarm(
  alarms: AlarmModule,
  info: AlarmInfo,
  snoozedUntil: number | null = null,
): Promise<void> {
  const at = new Date(snoozedUntil ?? info.fireAt);
  const id = alarmIdFor(info.reminderId);
  // Also clears a snoozed ring left from before.
  await alarms.cancelAlarmAsync(id);
  await alarms.scheduleAlarmAsync({
    id,
    hour: at.getHours(),
    minute: at.getMinutes(),
    timestamp: at.getTime(),
    title: info.title,
    ios: {
      alertTitle: info.title,
      stopButtonTitle: 'Done',
      secondaryButtonTitle: 'Snooze',
      secondaryButtonBehavior: 'recordOnly',
      metadata: {
        ...info,
        snoozeMinutes: SNOOZE_MINUTES,
        ...(snoozedUntil === null ? {} : { snoozedUntil }),
      },
    },
  });
}
