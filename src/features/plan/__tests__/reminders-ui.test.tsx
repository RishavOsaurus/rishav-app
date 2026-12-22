import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { resetHandledResponses } from '@/lib/notifications/actions';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

type Scheduled = {
  identifier: string;
  content: { title: string; data: { taskId: string; reminderId: string } };
};
const fake = (
  Notifications as unknown as {
    __fake: {
      state: { scheduled: Map<string, Scheduled> };
      reset(): void;
      respond(id: string, action: string, data: unknown): void;
    };
  }
).__fake;

const scheduled = () => [...fake.state.scheduled.values()];
const settle = () => act(async () => {}); // let background reminder syncing finish

beforeEach(() => {
  fake.reset();
  resetHandledResponses();
});

async function taskWithReminder(title: string) {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
  await fireEvent.changeText(screen.getByLabelText('Title'), title);
  await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
  // Reminders are chosen right in the New task form.
  await fireEvent.press(screen.getByRole('radio', { name: 'Pick a time' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
  await settle();
}

async function openTaskThenEdit(title: string) {
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  await fireEvent.press(screen.getByRole('button', { name: 'Edit task' }));
}

describe('Reminders', () => {
  it('adding a reminder schedules a phone notification for it', async () => {
    await taskWithReminder('Call the bank');
    expect(scheduled().map((n) => n.content.title)).toEqual(['Call the bank']);
    expect(scheduled()[0].content).toMatchObject({ body: expect.stringMatching(/^Due /) });
    // The task's page lists it.
    await fireEvent.press(screen.getByRole('button', { name: /^Call the bank/ }));
    expect(screen.getByLabelText(/^Reminders: Today at \d\d:\d\d$/)).toBeOnTheScreen();
  });

  it('deleting the reminder cancels the notification', async () => {
    await taskWithReminder('Call the bank');
    await openTaskThenEdit('Call the bank');
    await fireEvent.press(screen.getByRole('button', { name: /^Delete reminder / }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await settle();
    expect(scheduled()).toEqual([]);
  });

  it('"Mark done" from the notification completes the task', async () => {
    await taskWithReminder('Water plants');
    const [n] = scheduled();
    await act(async () => fake.respond(n.identifier, 'done', n.content.data));
    await settle();
    expect(screen.queryByRole('checkbox', { name: 'Mark Water plants done' })).toBeNull();
    expect(scheduled()).toEqual([]);
  });

  it('"Snooze" moves the reminder ten minutes from now', async () => {
    await taskWithReminder('Stretch');
    const [n] = scheduled();
    const before = Date.now();
    await act(async () => fake.respond(n.identifier, 'snooze', n.content.data));
    await settle();
    const [again] = scheduled() as unknown as { trigger: { date: Date } }[];
    const at = new Date(again.trigger.date).getTime();
    expect(at).toBeGreaterThanOrEqual(before + 10 * 60_000 - 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 10 * 60_000 + 1000);
  });

  it('tapping the notification opens the task', async () => {
    await taskWithReminder('Read');
    const [n] = scheduled();
    await act(async () => router.navigate('/'));
    expect(screen).toHavePathname('/');
    await act(async () =>
      fake.respond(n.identifier, Notifications.DEFAULT_ACTION_IDENTIFIER, n.content.data),
    );
    await settle();
    expect(screen).toHavePathname(`/task/${n.content.data.taskId}`);
  });
});
