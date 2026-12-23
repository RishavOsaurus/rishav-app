import type { Db } from '@/lib/db/database';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { addDays, localDateTimeToIso, todayLocal } from '@/lib/time';

import { nextOccurrence, yearsAt } from '../domain/annual';
import { reminderBody } from '../domain/labels';
import { allDates } from './upcoming-repo';

/**
 * The birthday and important-date reminders that should be on the phone: for
 * each date's next occurrence, the day before and on the day at the date's own
 * time, unless the person's or the date's reminders are off. Times already
 * past are left out; once the day is over the next year's are scheduled on the
 * next sync.
 */
export async function listPersonReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  const dates = await allDates(db);
  const today = todayLocal(now);
  const out: DesiredReminder[] = [];

  for (const d of dates) {
    if (d.remind !== 1 || d.person_remind !== 1) continue;
    // Today counts as the next occurrence all day, so its reminder is
    // kept until it goes off; the day-before one is already past by then.
    const on = nextOccurrence(d, today);
    if (on === null) continue; // past the end of the Nepali table
    const years = yearsAt(d.year, on, d.calendar);
    const slots = [
      { suffix: 'eve', day: addDays(on, -1), dayBefore: true },
      { suffix: 'day', day: on, dayBefore: false },
    ];
    for (const slot of slots) {
      const fireAt = localDateTimeToIso(slot.day, d.remind_time);
      if (Date.parse(fireAt) <= now.getTime()) continue;
      out.push({
        id: `date-${d.id}-${on}-${slot.suffix}`,
        kind: 'person',
        task_id: d.person_id,
        fire_at: fireAt,
        title: d.name,
        style: slot.dayBefore ? 'notification' : d.alert_style,
        body: reminderBody(d.kind, d.label, years, slot.dayBefore),
      });
    }
  }
  return out;
}

/** Whether a birthday or date alarm that went off is still wanted. */
export async function isPersonAlarmLive(db: Db, reminderId: string): Promise<boolean> {
  // Ids are `date-<uuid>-<day>-day`, as made above.
  const dateId = reminderId.slice('date-'.length, 'date-'.length + 36);
  const date = (await allDates(db)).find((d) => d.id === dateId);
  return date?.remind === 1 && date.person_remind === 1 && date.alert_style === 'alarm';
}
