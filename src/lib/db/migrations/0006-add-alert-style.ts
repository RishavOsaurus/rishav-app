import type { Migration } from '../migrate';

/**
 * Migration 6: a reminder can ring like an alarm (specs/alarm-reminders).
 *
 * `alert_style` is 'notification' (as before) or 'alarm', on each task
 * reminder, each habit and each important date. Existing rows stay
 * notifications. `remind_time` on important dates is the local time its
 * reminders arrive; it was always 09:00, which stays the default. Only adds
 * columns.
 *
 * Down (manual, if ever needed):
 *   ALTER TABLE task_reminders DROP COLUMN alert_style;
 *   ALTER TABLE habits DROP COLUMN alert_style;
 *   ALTER TABLE important_dates DROP COLUMN alert_style;
 *   ALTER TABLE important_dates DROP COLUMN remind_time;
 */
export const addAlertStyle: Migration = {
  version: 6,
  name: 'add alert style',
  sql: `
    ALTER TABLE task_reminders ADD COLUMN alert_style TEXT NOT NULL DEFAULT 'notification'
      CHECK (alert_style IN ('notification', 'alarm'));
    ALTER TABLE habits ADD COLUMN alert_style TEXT NOT NULL DEFAULT 'notification'
      CHECK (alert_style IN ('notification', 'alarm'));
    ALTER TABLE important_dates ADD COLUMN alert_style TEXT NOT NULL DEFAULT 'notification'
      CHECK (alert_style IN ('notification', 'alarm'));
    ALTER TABLE important_dates ADD COLUMN remind_time TEXT NOT NULL DEFAULT '09:00'
      CHECK (remind_time GLOB '[01][0-9]:[0-5][0-9]' OR remind_time GLOB '2[0-3]:[0-5][0-9]');
  `,
};
