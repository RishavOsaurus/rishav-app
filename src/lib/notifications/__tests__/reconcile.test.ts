import { MAX_SCHEDULED, reconcile, signatureOf, type DesiredReminder } from '../reconcile';

const now = new Date('2026-12-16T10:00:00.000Z');
const reminder = (id: string, fire_at: string, title = 'Task'): DesiredReminder => ({
  id,
  task_id: `t-${id}`,
  fire_at,
  title,
});
const scheduledAs = (r: DesiredReminder) => ({ identifier: r.id, signature: signatureOf(r) });

describe('reconcile', () => {
  it('schedules new future reminders and skips past ones', () => {
    const future = reminder('a', '2026-12-16T11:00:00.000Z');
    const past = reminder('b', '2026-12-16T09:00:00.000Z');
    expect(reconcile([future, past], [], now)).toEqual({ cancel: [], schedule: [future] });
  });

  it('leaves unchanged reminders alone', () => {
    const r = reminder('a', '2026-12-16T11:00:00.000Z');
    expect(reconcile([r], [scheduledAs(r)], now)).toEqual({ cancel: [], schedule: [] });
  });

  it('reschedules a reminder whose time or title changed', () => {
    const before = reminder('a', '2026-12-16T11:00:00.000Z', 'Old');
    const after = reminder('a', '2026-12-16T12:00:00.000Z', 'Old');
    const renamed = reminder('a', '2026-12-16T11:00:00.000Z', 'New');
    expect(reconcile([after], [scheduledAs(before)], now)).toEqual({
      cancel: ['a'],
      schedule: [after],
    });
    expect(reconcile([renamed], [scheduledAs(before)], now)).toEqual({
      cancel: ['a'],
      schedule: [renamed],
    });
  });

  it('cancels notifications for reminders that no longer exist (deleted, task done)', () => {
    const gone = reminder('x', '2026-12-17T08:00:00.000Z');
    expect(
      reconcile([], [scheduledAs(gone), { identifier: 'stray', signature: null }], now),
    ).toEqual({
      cancel: ['x', 'stray'],
      schedule: [],
    });
  });

  it(`keeps only the nearest ${MAX_SCHEDULED}`, () => {
    const many = Array.from({ length: 70 }, (_, i) =>
      reminder(`r${i}`, new Date(now.getTime() + (70 - i) * 3_600_000).toISOString()),
    );
    const { schedule } = reconcile(many, [], now);
    expect(schedule).toHaveLength(MAX_SCHEDULED);
    expect(schedule[0].id).toBe('r69'); // the soonest
    // A far-off one that was scheduled earlier makes room for nearer ones.
    const far = many[0];
    expect(reconcile(many, [scheduledAs(far)], now).cancel).toEqual([far.id]);
  });
});
