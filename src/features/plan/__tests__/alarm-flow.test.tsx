import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import * as AlarmPackage from 'react-native-alarm-scheduler';

import { getAppDb } from '@/lib/db/app-db';
import { alarmModule } from '@/lib/alarms/native';
import { notifyLocalChange } from '@/lib/local-changes';
import { addDays, localDateTimeToIso, todayLocal } from '@/lib/time';
import { logsOf } from '@/features/growth/data/habit-logs-repo';
import { createHabit } from '@/features/growth/data/habits-repo';
import { habitInputSchema } from '@/features/growth/domain/schema';
import { createPerson, getPerson } from '@/features/people/data/people-repo';
import { personInputSchema } from '@/features/people/domain/schema';

import { listReminders } from '../data/reminders-repo';
import { createTask, getTask, setTaskDone } from '../data/tasks-repo';
import { taskInputSchema } from '../domain/schema';

jest.mock('@/lib/alarms/native', () => ({ alarmModule: jest.fn() }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

type StoredAlarm = {
  id: string;
  title: string;
  timestamp: number;
  metadata: { kind: string };
  ios: object;
};
const phone = (
  AlarmPackage as unknown as {
    __fake: {
      state: { status: string; alarms: Map<string, StoredAlarm>; actions: unknown[] };
      reset(): void;
      done(id: string, at?: number): void;
      snooze(id: string, at?: number): void;
      failedSnooze(id: string, at?: number): void;
    };
  }
).__fake;
const notes = (
  Notifications as unknown as {
    __fake: {
      state: {
        permission: { granted: boolean; canAskAgain: boolean };
        scheduled: Map<string, { content: { title: string } }>;
      };
      reset(): void;
    };
  }
).__fake;

const alarms = () => [...phone.state.alarms.values()];
const notificationTitles = () => [...notes.state.scheduled.values()].map((n) => n.content.title);
const settle = async () => {
  for (let i = 0; i < 5; i++) await act(async () => {});
};
const changed = async () => {
  await act(async () => notifyLocalChange());
  await settle();
};
const openEdit = async (id: string) => {
  await act(async () => router.push({ pathname: '/task/[id]/edit', params: { id } }));
  await settle();
};
const inAnHour = () => new Date(Date.now() + 3_600_000);

beforeEach(() => {
  phone.reset();
  notes.reset();
  jest.mocked(alarmModule).mockReturnValue(AlarmPackage.default as never);
});

const start = async () => {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await settle();
};
const alarmTask = async (extra: object = {}, at = inAnHour()) => {
  const task = await createTask(
    getAppDb(),
    taskInputSchema.parse({ title: 'Take medicine', ...extra }),
    new Date(),
    [{ at, alert_style: 'alarm' }],
  );
  await changed();
  return task;
};

describe('a task alarm', () => {
  it('is chosen in the form and set on the phone, not as a notification too', async () => {
    await start();
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Take medicine');
    await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pick a time' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Alarm' }));
    expect(await screen.findByText(/^Rings out loud, even on silent/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    await settle();

    expect(alarms()).toHaveLength(1);
    expect(alarms()[0]).toMatchObject({
      title: 'Take medicine',
      ios: { stopButtonTitle: 'Done', secondaryButtonTitle: 'Snooze' },
    });
    expect(notificationTitles()).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: /^Take medicine/ }));
    expect(screen.getByLabelText(/^Reminders: Today at \d\d:\d\d \(alarm\)$/)).toBeOnTheScreen();
  });

  it('switches to a notification and back when edited, never both', async () => {
    await start();
    const task = await alarmTask();
    for (const [style, alarmCount, titles] of [
      ['Notification', 0, ['Take medicine']],
      ['Alarm', 1, []],
    ] as const) {
      await openEdit(task.id);
      await fireEvent.press(screen.getByRole('radio', { name: style }));
      await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
      await settle();
      expect(alarms()).toHaveLength(alarmCount);
      expect(notificationTitles()).toEqual(titles);
    }
  });

  it('"Done" completes the task once, even for a repeating one', async () => {
    await start();
    const task = await alarmTask({
      due_date: todayLocal(),
      recurrence: { kind: 'daily', interval: 1 },
    });
    await act(async () => phone.done(alarms()[0].id));
    await settle();
    await changed();
    expect((await getTask(getAppDb(), task.id))?.completed_at).not.toBeNull();
    const open = await getAppDb().all('SELECT id FROM tasks WHERE completed_at IS NULL');
    expect(open).toHaveLength(1);
    // The next day's occurrence rings as an alarm too.
    expect(alarms()).toHaveLength(1);
    expect(phone.state.actions).toEqual([]);
  });

  it('"Snooze" keeps the ring the phone set, and a repeating task keeps its time', async () => {
    await start();
    // It rings as soon as the phone has it: a moment from now.
    const at = new Date(Date.now() + 1500);
    const task = await alarmTask(
      { due_date: todayLocal(), recurrence: { kind: 'daily', interval: 1 } },
      at,
    );
    const { id } = alarms()[0];
    await act(async () => jest.advanceTimersByTime(1600));
    const { default: module } = AlarmPackage;
    jest.mocked(module.scheduleAlarmAsync).mockClear();
    jest.mocked(module.cancelAlarmAsync).mockClear();

    // Snoozed twice: the app leaves the phone's own next ring alone.
    await act(async () => phone.snooze(id));
    await settle();
    await act(async () => phone.snooze(id));
    await settle();
    await changed();
    expect(alarms()).toHaveLength(1);
    expect(module.scheduleAlarmAsync).not.toHaveBeenCalled();
    expect(module.cancelAlarmAsync).not.toHaveBeenCalled();
    expect((await listReminders(getAppDb(), task.id))[0].fire_at).toBe(at.toISOString());

    await act(async () => phone.done(id));
    await settle();
    expect((await getTask(getAppDb(), task.id))?.completed_at).not.toBeNull();
    // Tomorrow's alarm is at the usual time, not ten or twenty minutes later.
    expect(alarms().map((a) => a.timestamp)).toEqual([at.getTime() + 86_400_000]);
  });

  it('is set again by the app when the phone could not snooze it', async () => {
    await start();
    await alarmTask({}, new Date(Date.now() + 1500));
    await act(async () => jest.advanceTimersByTime(1600));
    const at = Date.now();
    await act(async () => phone.failedSnooze(alarms()[0].id, at));
    await settle();
    expect(alarms().map((a) => a.timestamp)).toEqual([at + 10 * 60_000]);
  });

  it('goes away when the task is finished in the app', async () => {
    await start();
    const task = await alarmTask();
    await setTaskDone(getAppDb(), task.id, true);
    await changed();
    expect(alarms()).toEqual([]);
  });

  it('works without notification permission', async () => {
    notes.state.permission = { granted: false, canAskAgain: false };
    await start();
    await alarmTask();
    expect(alarms()).toHaveLength(1);
  });

  it.each([
    ['alarms are refused', () => (phone.state.status = 'denied')],
    ['the app cannot ring alarms', () => jest.mocked(alarmModule).mockReturnValue(null)],
    [
      'the phone fails to set it',
      () =>
        jest
          .mocked(AlarmPackage.default.scheduleAlarmAsync)
          .mockRejectedValueOnce(new Error('limit reached')),
    ],
  ])('arrives as a notification when %s', async (_name, arrange) => {
    await start();
    arrange();
    await alarmTask();
    expect(alarms()).toEqual([]);
    expect(notificationTitles()).toEqual(['Take medicine']);
  });

  it('says so in the form when alarms are refused', async () => {
    phone.state.status = 'denied';
    await start();
    const task = await alarmTask();
    await openEdit(task.id);
    expect(await screen.findByText(/^Alarms are off for this app/)).toBeOnTheScreen();
  });
});

describe('a habit alarm', () => {
  it('"Done" ticks that day', async () => {
    await start();
    const today = todayLocal();
    const habit = await createHabit(
      getAppDb(),
      habitInputSchema.parse({
        name: 'Read',
        target: 3,
        reminder_time: '23:59',
        alert_style: 'alarm',
      }),
    );
    await changed();
    expect(alarms()).toHaveLength(7);
    const first = alarms().sort((a, b) => a.timestamp - b.timestamp)[0];
    expect(new Date(first.timestamp).toISOString()).toBe(localDateTimeToIso(today, '23:59'));

    await act(async () => phone.done(first.id));
    await settle();
    expect((await logsOf(getAppDb(), habit.id)).get(today)).toBe(3);
    expect(alarms()).toHaveLength(6);
  });
});

describe('a birthday alarm', () => {
  it('rings on the day at its own time; the day before stays a notification', async () => {
    await start();
    const day = addDays(todayLocal(), 3);
    const [, month, date] = day.split('-').map(Number);
    const person = await createPerson(
      getAppDb(),
      personInputSchema(todayLocal()).parse({
        name: 'Sita',
        birthday: { month, day: date, year: null },
        birthday_reminder: { alert_style: 'alarm', remind_time: '07:30' },
      }),
    );
    await changed();
    expect(alarms().map((a) => new Date(a.timestamp).toISOString())).toEqual([
      localDateTimeToIso(day, '07:30'),
    ]);
    expect(notificationTitles()).toEqual(['Sita']);

    await act(async () => phone.done(alarms()[0].id));
    await settle();
    expect(await getPerson(getAppDb(), person.id)).toMatchObject({ name: 'Sita' });
  });
});
