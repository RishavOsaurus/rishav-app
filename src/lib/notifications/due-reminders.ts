import { addDays, daysBetween, localDateTimeToIso, type LocalDate } from '@/lib/time';

import type { AlertStyle } from './alert-style';
import type { LinkPage } from './actions';
import type { DesiredReminder } from './reconcile';

export type DueSettings = {
  remind: number;
  /** Also remind this many days before; 0 for only on the day. */
  remind_before: number;
  alert_style: AlertStyle;
  remind_time: string;
};

const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

/**
 * The reminders for something due on a day: one ahead (always a notification)
 * and one on the day in the chosen style. `verb` is "Due", "Expires"… Amounts
 * are never included: these show on the lock screen.
 */
export function dueReminders(
  item: DueSettings & { page: LinkPage; title: string; day: LocalDate; verb: string },
  now: Date,
): DesiredReminder[] {
  if (item.remind !== 1) return [];
  const ahead = item.remind_before > 0 ? [addDays(item.day, -item.remind_before)] : [];
  return [...ahead, item.day]
    .map((on): DesiredReminder => ({
      id: `${item.page.on}-${item.page.id}-${item.day}-${on === item.day ? 'day' : 'ahead'}`,
      kind: 'link',
      task_id: `${item.page.on}/${item.page.id}`,
      fire_at: localDateTimeToIso(on, item.remind_time),
      title: item.title,
      body: `${item.verb} ${inDays(daysBetween(on, item.day))}`,
      style: on === item.day ? item.alert_style : 'notification',
    }))
    .filter((r) => Date.parse(r.fire_at) > now.getTime());
}
