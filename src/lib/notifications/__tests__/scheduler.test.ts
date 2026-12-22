import * as Notifications from 'expo-notifications';

import { migrations } from '@/lib/db/migrations';
import { listFutureReminders, addReminder } from '@/features/plan/data/reminders-repo';
import { createTask, setTaskDone } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';

import { createTestDb } from '../../../../jest/sqlite-node';
import { DONE_ACTION, intentFor, resetHandledResponses, SNOOZE_ACTION } from '../actions';
import { REMINDER_CATEGORY, syncReminders } from '../scheduler';

type Fake = {
  state: {
    permission: { granted: boolean; canAskAgain: boolean };
    scheduled: Map<string, { content: { title: string } }>;
  };
  reset(): void;
  respond(id: string, action: string, data: unknown): Notifications.NotificationResponse;
};
const fake = (Notifications as unknown as { __fake: Fake }).__fake;
const now = new Date('2026-12-16T10:00:00.000Z');
const source = (db: Parameters<typeof listFutureReminders>[0], at: Date) =>
  listFutureReminders(db, at);

beforeEach(() => {
  fake.reset();
  resetHandledResponses();
});

describe('syncReminders', () => {
  it('schedules future reminders with the task title and the action buttons', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, taskInputSchema.parse({ title: 'Pay rent' }));
    const r = await addReminder(db, task.id, new Date('2026-12-16T12:00:00Z'));
    await syncReminders(db, source, () => now);

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]).toMatchObject({
      identifier: r.id,
      content: {
        title: 'Pay rent',
        categoryIdentifier: REMINDER_CATEGORY,
        data: { taskId: task.id, reminderId: r.id },
      },
    });
  });

  it('cancels the notification when the task is done', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, taskInputSchema.parse({ title: 'A' }));
    await addReminder(db, task.id, new Date('2026-12-16T12:00:00Z'));
    await syncReminders(db, source, () => now);
    await setTaskDone(db, task.id, true);
    await syncReminders(db, source, () => now);
    expect(fake.state.scheduled.size).toBe(0);
  });

  it('schedules nothing without notification permission', async () => {
    fake.state.permission = { granted: false, canAskAgain: false };
    const db = await createTestDb(migrations);
    const task = await createTask(db, taskInputSchema.parse({ title: 'A' }));
    await addReminder(db, task.id, new Date('2026-12-16T12:00:00Z'));
    await syncReminders(db, source, () => now);
    expect(fake.state.scheduled.size).toBe(0);
  });

  it('folds overlapping calls into one extra run', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, taskInputSchema.parse({ title: 'A' }));
    await addReminder(db, task.id, new Date('2026-12-16T12:00:00Z'));
    const spy = jest.fn(source);
    await Promise.all([
      syncReminders(db, spy, () => now),
      syncReminders(db, spy, () => now),
      syncReminders(db, spy, () => now),
    ]);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(fake.state.scheduled.size).toBe(1);
  });
});

describe('intentFor', () => {
  const data = { taskId: 't1', reminderId: 'r1', signature: 's' };

  it('maps buttons and taps to what the app should do', () => {
    expect(intentFor(fake.respond('r1', SNOOZE_ACTION, data))).toEqual({
      kind: 'snooze',
      reminderId: 'r1',
    });
    expect(intentFor(fake.respond('r1', DONE_ACTION, data))).toEqual({
      kind: 'done',
      taskId: 't1',
    });
    expect(intentFor(fake.respond('r1', Notifications.DEFAULT_ACTION_IDENTIFIER, data))).toEqual({
      kind: 'open',
      taskId: 't1',
    });
  });

  it('acts on the same response only once', () => {
    const response = fake.respond('r1', DONE_ACTION, data);
    expect(intentFor(response)).not.toBeNull();
    expect(intentFor(response)).toBeNull();
  });

  it('ignores notifications that are not reminders', () => {
    expect(intentFor(fake.respond('other', DONE_ACTION, { something: 'else' }))).toBeNull();
  });
});
