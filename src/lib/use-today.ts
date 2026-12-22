import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayLocal, type LocalDate } from './time';

/** Milliseconds until the next local midnight (plus a second of margin). */
export function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return next.getTime() - now.getTime();
}

/**
 * Today's local date, kept current: it changes at midnight while the app is
 * open, and is re-checked whenever the app comes back to the front.
 */
export function useToday(): LocalDate {
  const [today, setToday] = useState(() => todayLocal());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setToday(todayLocal());
        schedule();
      }, msUntilMidnight(new Date()));
    };
    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setToday(todayLocal());
      clearTimeout(timer);
      schedule();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return today;
}
