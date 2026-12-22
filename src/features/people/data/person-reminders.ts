import type { Db } from '@/lib/db/database';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { addDays, localDateTimeToIso, todayLocal } from '@/lib/time';

import { nextOccurrence, yearsAt } from '../domain/annual';
import { reminderBody } from '../domain/labels';
import { allDates } from './upcoming-repo';

/** Birthday and date reminders go off at this local time. */
export const PERSON_REMINDER_TIME = '09:00';

/**
 * The birthday and important-date reminders that should be on the phone: for
 * each date's next occurrence, 9:00 the day before and 9:00 on the day, unless
 * the person's or the date's reminders are off. Times already past are left
 * out; once the day is over the next year's are scheduled on the next sync.
 */
export async function listPersonReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  const dates = await allDates(db);
  const today = todayLocal(now);
  const out: DesiredReminder[] = [];

  for (const d of dates) {
    if (d.remind !== 1 || d.person_remind !== 1) continue;
    // Today counts as the next occurrence all day, so its 9:00 reminder is
    // kept until it goes off; the day-before one is already past by then.
    const on = nextOccurrence(d, today);
    if (on === null) continue; // past the end of the Nepali table
    const years = yearsAt(d.year, on, d.calendar);
    const slots = [
      { suffix: 'eve', day: addDays(on, -1), dayBefore: true },
      { suffix: 'day', day: on, dayBefore: false },
    ];
    for (const slot of slots) {
      const fireAt = localDateTimeToIso(slot.day, PERSON_REMINDER_TIME);
      if (Date.parse(fireAt) <= now.getTime()) continue;
      out.push({
        id: `date-${d.id}-${on}-${slot.suffix}`,
        kind: 'person',
        task_id: d.person_id,
        fire_at: fireAt,
        title: d.name,
        body: reminderBody(d.kind, d.label, years, slot.dayBefore),
      });
    }
  }
  return out;
}
