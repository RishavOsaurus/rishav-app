import { listHabitReminders } from '@/features/growth/data/habit-reminders';
import { createHabit } from '@/features/growth/data/habits-repo';
import { habitInputSchema } from '@/features/growth/domain/schema';
import { migrations } from '@/lib/db/migrations';
import { MAX_SCHEDULED, reconcile } from '@/lib/notifications/reconcile';
import { localDateTimeToIso } from '@/lib/time';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { dateInputSchema, personInputSchema } from '../../domain/schema';
import { addDate, deleteDate, setDateRemind } from '../dates-repo';
import { createPerson, deletePerson, setPersonRemind, updatePerson } from '../people-repo';
import { listPersonReminders } from '../person-reminders';

// Wednesday 16 Dec 2026, 10:00 local.
const now = new Date(2026, 11, 16, 10, 0);
const person = (input: object) => personInputSchema('2026-12-16').parse(input);

describe('birthday and date reminders', () => {
  it('reminds at 9:00 the day before and on the day, saying the age', async () => {
    const db = await createTestDb(migrations);
    const p = await createPerson(
      db,
      person({ name: 'Sita', birthday: { month: 12, day: 20, year: 1996 } }),
      now,
    );
    const out = await listPersonReminders(db, now);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      kind: 'person',
      task_id: p.id,
      fire_at: localDateTimeToIso('2026-12-19', '09:00'),
      title: 'Sita',
      body: 'Birthday tomorrow · turns 30',
    });
    expect(out[0].id).toMatch(/^date-.+-2026-12-20-eve$/);
    expect(out[1]).toMatchObject({
      fire_at: localDateTimeToIso('2026-12-20', '09:00'),
      body: 'Birthday today · turns 30',
    });
  });

  it('skips times already past: today after 9:00 is done, tomorrow keeps only its day', async () => {
    const db = await createTestDb(migrations);
    await createPerson(db, person({ name: 'Today', birthday: { month: 12, day: 16 } }), now);
    await createPerson(db, person({ name: 'Tomorrow', birthday: { month: 12, day: 17 } }), now);
    const out = await listPersonReminders(db, now);
    // Tomorrow's day-before reminder was 9:00 today, already gone by 10:00.
    expect(out.map((r) => [r.title, r.body])).toEqual([['Tomorrow', 'Birthday today']]);
    // Before 9:00 today's on-the-day reminder is still to come.
    const early = await listPersonReminders(db, new Date(2026, 11, 16, 8, 0));
    expect(early.filter((r) => r.title === 'Today').map((r) => r.body)).toEqual(['Birthday today']);
  });

  it('puts 29 February on the 28th in a non-leap year', async () => {
    const db = await createTestDb(migrations);
    await createPerson(db, person({ name: 'Leap', birthday: { month: 2, day: 29 } }), now);
    const out = await listPersonReminders(db, now);
    expect(out.map((r) => r.fire_at)).toEqual([
      localDateTimeToIso('2027-02-27', '09:00'),
      localDateTimeToIso('2027-02-28', '09:00'),
    ]);
  });

  it('follows the switches, edits and deletes', async () => {
    const db = await createTestDb(migrations);
    const p = await createPerson(db, person({ name: 'Mum', birthday: { month: 1, day: 5 } }), now);
    const a = await addDate(
      db,
      p.id,
      dateInputSchema.parse({ kind: 'anniversary', date: { month: 1, day: 10, year: 2000 } }),
      now,
    );
    expect(await listPersonReminders(db, now)).toHaveLength(4);
    expect((await listPersonReminders(db, now))[3].body).toBe('Anniversary today · 27 years');

    await setDateRemind(db, a.id, false, now);
    expect(await listPersonReminders(db, now)).toHaveLength(2);
    await setPersonRemind(db, p.id, false, now);
    expect(await listPersonReminders(db, now)).toEqual([]);
    await setPersonRemind(db, p.id, true, now);

    await updatePerson(db, p.id, person({ name: 'Mother', birthday: { month: 1, day: 6 } }), now);
    const after = await listPersonReminders(db, now);
    expect(after.map((r) => r.title)).toEqual(['Mother', 'Mother']);
    expect(after[1].fire_at).toBe(localDateTimeToIso('2027-01-06', '09:00'));

    await setDateRemind(db, a.id, true, now);
    await deleteDate(db, a.id, now);
    expect(await listPersonReminders(db, now)).toHaveLength(2);
    await deletePerson(db, p.id, now);
    expect(await listPersonReminders(db, now)).toEqual([]);
  });

  it('shares the 60 slots with habits, nearest first', async () => {
    const db = await createTestDb(migrations);
    for (let i = 0; i < 10; i++) {
      await createHabit(db, habitInputSchema.parse({ name: `H${i}`, reminder_time: '21:00' }), now);
    }
    await createPerson(db, person({ name: 'Sita', birthday: { month: 12, day: 18 } }), now);
    const desired = [
      ...(await listHabitReminders(db, now)),
      ...(await listPersonReminders(db, now)),
    ];
    expect(desired).toHaveLength(72);
    const { schedule } = reconcile(desired, [], now);
    expect(schedule).toHaveLength(MAX_SCHEDULED);
    expect(schedule.filter((r) => r.title === 'Sita')).toHaveLength(2);
  });
});
