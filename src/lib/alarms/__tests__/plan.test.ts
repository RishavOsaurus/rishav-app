import type { DesiredReminder } from '@/lib/notifications/reconcile';

import { alarmIdFor } from '../alarm-id';
import { infoOf, MAX_ALARMS, planAlarms, type PhoneAlarm } from '../plan';

const now = new Date('2026-12-24T10:00:00.000Z');
const reminder = (id: string, fire_at: string, title = 'Pay rent'): DesiredReminder => ({
  id,
  task_id: `task-${id}`,
  fire_at,
  title,
  style: 'alarm',
});
const onPhone = (r: DesiredReminder, snoozedUntil: number | null = null): PhoneAlarm => ({
  alarmId: alarmIdFor(r.id),
  info: infoOf(r),
  snoozedUntil,
});
const yes = () => true;
const no = () => false;
const later = '2026-12-24T12:00:00.000Z';
const earlier = '2026-12-24T09:58:00.000Z';

describe('alarmIdFor', () => {
  it('gives every reminder its own steady UUID, in capitals', () => {
    const ids = Array.from({ length: 2000 }, (_, i) => alarmIdFor(`habit-abc-${i}`));
    expect(new Set(ids).size).toBe(2000);
    expect(alarmIdFor('habit-abc-7')).toBe(ids[7]);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-8[0-9A-F]{3}-A[0-9A-F]{3}-[0-9A-F]{12}$/);
    }
  });
});

describe('planAlarms', () => {
  it('sets new alarms, soonest first, and leaves matching ones alone', () => {
    const a = reminder('a', later);
    const b = reminder('b', '2026-12-24T11:00:00.000Z');
    const plan = planAlarms([a, b], [onPhone(a)], yes, now);
    expect(plan).toEqual({ cancel: [], schedule: [b], keep: [a] });
  });

  it('sets an alarm again when its time or title changed', () => {
    const old = onPhone(reminder('a', later));
    for (const changed of [
      reminder('a', '2026-12-24T13:00:00.000Z'),
      reminder('a', later, 'New'),
    ]) {
      expect(planAlarms([changed], [old], yes, now)).toEqual({
        cancel: [old.alarmId],
        schedule: [changed],
        keep: [],
      });
    }
  });

  it('removes a waiting alarm that is no longer wanted', () => {
    const old = onPhone(reminder('a', later));
    expect(planAlarms([], [old], yes, now).cancel).toEqual([old.alarmId]);
  });

  it('never silences an alarm that is ringing, until its task is done', () => {
    const ringing = onPhone(reminder('a', earlier));
    expect(planAlarms([], [ringing], yes, now).cancel).toEqual([]);
    expect(planAlarms([], [ringing], no, now).cancel).toEqual([ringing.alarmId]);
  });

  it('keeps a snoozed alarm waiting, unless it is no longer needed', () => {
    const snoozed = onPhone(reminder('a', earlier), Date.parse('2026-12-24T10:08:00.000Z'));
    expect(planAlarms([], [snoozed], yes, now).cancel).toEqual([]);
    expect(planAlarms([], [snoozed], no, now).cancel).toEqual([snoozed.alarmId]);
  });

  it('replaces a snoozed alarm when its reminder is given a new time', () => {
    const snoozed = onPhone(reminder('a', earlier), Date.parse('2026-12-24T10:08:00.000Z'));
    const moved = reminder('a', later);
    expect(planAlarms([moved], [snoozed], yes, now)).toEqual({
      cancel: [snoozed.alarmId],
      schedule: [moved],
      keep: [],
    });
  });

  it('forgets an alarm nobody answered for a day, and ones it does not know', () => {
    const old = onPhone(reminder('a', '2026-12-23T09:00:00.000Z'));
    const stranger = { alarmId: 'X', info: null, snoozedUntil: null };
    expect(planAlarms([], [old, stranger], yes, now).cancel).toEqual([old.alarmId, 'X']);
  });

  it('sets only the soonest alarms', () => {
    const many = Array.from({ length: MAX_ALARMS + 5 }, (_, i) =>
      reminder(`r${i}`, new Date(now.getTime() + (i + 1) * 60_000).toISOString()),
    );
    const { schedule } = planAlarms([...many].reverse(), [], yes, now);
    expect(schedule).toEqual(many.slice(0, MAX_ALARMS));
  });
});
