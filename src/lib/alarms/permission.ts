import { alarmModule } from './native';

/** 'unavailable': this app or phone can't ring alarms at all (Expo Go, iOS before 26). */
export type AlarmAccess = 'granted' | 'denied' | 'undetermined' | 'unavailable';

const toAccess = (status: string): AlarmAccess =>
  status === 'authorized'
    ? 'granted'
    : status === 'denied'
      ? 'denied'
      : status === 'notDetermined'
        ? 'undetermined'
        : 'unavailable';

export async function alarmAccess(): Promise<AlarmAccess> {
  const alarms = alarmModule();
  return alarms ? toAccess((await alarms.getPermissionsAsync()).status) : 'unavailable';
}

/** Asks the first time only; the iPhone never shows the question twice. */
export async function requestAlarmAccess(): Promise<AlarmAccess> {
  const alarms = alarmModule();
  const current = await alarmAccess();
  if (!alarms || current !== 'undetermined') return current;
  return toAccess((await alarms.requestPermissionsAsync()).status);
}
