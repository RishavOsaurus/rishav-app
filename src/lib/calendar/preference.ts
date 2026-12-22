import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { notifyLocalChange } from '@/lib/local-changes';

/** Which calendar the owner reads dates in: English (AD) or Nepali (BS). */
export type CalendarKind = 'ad' | 'bs';

const KEY = 'calendar-preference';

export const parseCalendar = (value: string | null | undefined): CalendarKind =>
  value === 'bs' ? 'bs' : 'ad';

/** Sync read, so the first frame and non-React code (reminder text) agree. Falls back to AD. */
export function loadCalendar(): CalendarKind {
  try {
    return parseCalendar(Storage.getItemSync(KEY));
  } catch {
    return 'ad';
  }
}

type CalendarState = { calendar: CalendarKind; setCalendar: (c: CalendarKind) => void };

export const useCalendarStore = create<CalendarState>((set) => ({
  calendar: loadCalendar(),
  setCalendar: (calendar) => {
    set({ calendar });
    void Storage.setItemAsync(KEY, calendar).finally(() => {
      // Reminder text includes dates: reschedule them in the new calendar.
      notifyLocalChange();
    });
  },
}));

/** The owner's calendar, for components. */
export const useCalendar = () => useCalendarStore((s) => s.calendar);
