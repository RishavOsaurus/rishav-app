import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { alarmAccess, requestAlarmAccess, type AlarmAccess } from './permission';

/** Whether alarms can ring (null while checking), kept fresh when coming back from Settings. */
export function useAlarmAccess() {
  const [access, setAccess] = useState<AlarmAccess | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      alarmAccess().then(
        (a) => active && setAccess(a),
        () => active && setAccess('unavailable'),
      );
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const request = useCallback(async () => {
    try {
      setAccess(await requestAlarmAccess());
    } catch (error) {
      if (__DEV__) console.warn('[alarms] permission request failed', error);
    }
  }, []);

  return { access, request };
}
