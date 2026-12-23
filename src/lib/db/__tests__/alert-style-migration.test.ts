import { listReminders, addReminder, isTaskAlarmLive } from '@/features/plan/data/reminders-repo';
import { createTask, saveTaskEdits, setTaskDone } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import { createPerson, getPerson, updatePerson } from '@/features/people/data/people-repo';
import { isPersonAlarmLive, listPersonReminders } from '@/features/people/data/person-reminders';
import { personInputSchema } from '@/features/people/domain/schema';
import { createHabit } from '@/features/growth/data/habits-repo';
import { isHabitAlarmLive } from '@/features/growth/data/habit-reminders';
import { setCount } from '@/features/growth/data/habit-logs-repo';
import { habitInputSchema } from '@/features/growth/domain/schema';
import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../jest/sqlite-node';

const now = new Date('2026-12-24T03:00:00.000Z');
const at = new Date('2026-12-24T12:00:00.000Z');
const data = taskInputSchema.parse({ title: 'Pay rent' });

const AT = '2026-12-01T00:00:00.000Z';

describe('migration 6', () => {
  it('keeps existing rows, as notifications, with dates at 09:00', async () => {
    const db = await createTestDb(migrations.slice(0, 5));
    await db.run('INSERT INTO people (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', [
      'p',
      'Sita',
      AT,
      AT,
    ]);
    await db.run(
      "INSERT INTO important_dates (id, person_id, kind, month, day, created_at, updated_at) VALUES ('d', 'p', 'birthday', 1, 1, ?, ?)",
      [AT, AT],
    );
    await db.run(
      "INSERT INTO habits (id, name, created_at, updated_at) VALUES ('h', 'Read', ?, ?)",
      [AT, AT],
    );
    db.raw.exec(migrations[5].sql);
    expect(await db.get('SELECT alert_style, remind_time FROM important_dates')).toEqual({
      alert_style: 'notification',
      remind_time: '09:00',
    });
    expect(await db.get('SELECT alert_style FROM habits')).toEqual({ alert_style: 'notification' });
    await expect(db.run("UPDATE habits SET alert_style = 'loud'")).rejects.toThrow();
    await expect(db.run("UPDATE important_dates SET remind_time = '24:00'")).rejects.toThrow();
  });
});

describe('the alarm style', () => {
  it('is saved, kept, changed and backed up with a task reminder', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, data, now, [{ at, alert_style: 'alarm' }]);
    const [saved] = await listReminders(db, task.id);
    expect(saved.alert_style).toBe('alarm');

    const draft = { id: saved.id, at, touched: false };
    await saveTaskEdits(db, task.id, data, [draft], now);
    expect((await listReminders(db, task.id))[0].alert_style).toBe('alarm');
    await saveTaskEdits(db, task.id, data, [{ ...draft, alert_style: 'notification' }], now);
    expect((await listReminders(db, task.id))[0].alert_style).toBe('notification');

    const queued = await db.all<{ payload: string }>(
      "SELECT payload FROM sync_outbox WHERE entity = 'task_reminders' ORDER BY rowid",
    );
    expect(queued.map((q) => JSON.parse(q.payload).alert_style)).toEqual(['alarm', 'notification']);
  });

  it('knows when an alarm that went off is no longer needed', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, data, now);
    const alarm = await addReminder(db, task.id, at, now, 'alarm');
    const plain = await addReminder(db, task.id, at, now);
    expect(await isTaskAlarmLive(db, alarm.id)).toBe(true);
    expect(await isTaskAlarmLive(db, plain.id)).toBe(false);
    await setTaskDone(db, task.id, true, now);
    expect(await isTaskAlarmLive(db, alarm.id)).toBe(false);

    const habit = await createHabit(
      db,
      habitInputSchema.parse({ name: 'Read', reminder_time: '08:00', alert_style: 'alarm' }),
      now,
    );
    expect(await isHabitAlarmLive(db, habit.id, '2026-12-24')).toBe(true);
    await setCount(db, habit.id, '2026-12-24', 1, '2026-12-24', now);
    expect(await isHabitAlarmLive(db, habit.id, '2026-12-24')).toBe(false);
  });

  it('lives on a birthday with its time, and changing only those saves', async () => {
    const db = await createTestDb(migrations);
    const form = (extra: object) =>
      personInputSchema('2026-12-24').parse({
        name: 'Sita',
        birthday: { month: 12, day: 27, year: null },
        ...extra,
      });
    const person = await createPerson(db, form({}), now);
    expect((await getPerson(db, person.id))?.birthday).toMatchObject({
      alert_style: 'notification',
      remind_time: '09:00',
    });
    const birthday_reminder = { alert_style: 'alarm', remind_time: '07:30' };
    await updatePerson(db, person.id, form({ birthday_reminder }), now);
    expect((await getPerson(db, person.id))?.birthday).toMatchObject(birthday_reminder);

    const reminders = await listPersonReminders(db, now);
    expect(reminders.map((r) => r.style)).toEqual(['notification', 'alarm']);
    expect(await isPersonAlarmLive(db, reminders[1].id)).toBe(true);
    // A form that says nothing about the reminder leaves it alone.
    await updatePerson(db, person.id, form({}), now);
    expect((await getPerson(db, person.id))?.birthday).toMatchObject(birthday_reminder);
  });
});
