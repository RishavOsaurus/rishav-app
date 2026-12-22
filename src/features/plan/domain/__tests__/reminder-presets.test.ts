import { localDateTimeToIso } from '@/lib/time';

import { defaultReminderTime, reminderPresets } from '../reminder-presets';

const local = (date: string, time: string) => new Date(localDateTimeToIso(date, time));
const now = local('2026-12-16', '12:00');

describe('reminderPresets', () => {
  it('offers times relative to a timed task', () => {
    const presets = reminderPresets({ due_date: '2026-12-18', due_time: '10:00' }, now);
    expect(presets.map((p) => [p.label, p.at.getTime()])).toEqual([
      ['At due time', local('2026-12-18', '10:00').getTime()],
      ['10 min before', local('2026-12-18', '09:50').getTime()],
      ['1 hour before', local('2026-12-18', '09:00').getTime()],
      ['1 day before', local('2026-12-17', '10:00').getTime()],
    ]);
  });

  it('offers morning-of and day-before for an all-day task', () => {
    expect(
      reminderPresets({ due_date: '2026-12-18', due_time: null }, now).map((p) => p.label),
    ).toEqual(['Morning of (9:00)', 'Day before (18:00)']);
  });

  it('never offers a time that has passed', () => {
    const presets = reminderPresets({ due_date: '2026-12-16', due_time: '12:30' }, now);
    expect(presets.map((p) => p.label)).toEqual(['At due time', '10 min before']);
  });

  it('falls back to "In 1 hour" when every dated choice has passed', () => {
    expect(
      reminderPresets({ due_date: '2026-12-16', due_time: null }, now).map((p) => p.label),
    ).toEqual(['In 1 hour']);
  });

  it('offers soon and tomorrow for a task without a date', () => {
    expect(reminderPresets({ due_date: null, due_time: null }, now).map((p) => p.label)).toEqual([
      'In 1 hour',
      'Tomorrow 9:00',
    ]);
  });

  it('starts a custom reminder at the first quick choice', () => {
    expect(defaultReminderTime({ due_date: '2026-12-01', due_time: null }, now)).toEqual(
      new Date(now.getTime() + 3_600_000),
    );
    expect(defaultReminderTime({ due_date: '2026-12-18', due_time: '10:00' }, now)).toEqual(
      local('2026-12-18', '10:00'),
    );
  });
});
