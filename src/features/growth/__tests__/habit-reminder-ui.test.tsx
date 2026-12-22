import * as Notifications from 'expo-notifications';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { intentFor, resetHandledResponses } from '@/lib/notifications/actions';
import { HABIT_CATEGORY } from '@/lib/notifications/scheduler';
import { todayLocal } from '@/lib/time';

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
  content: { title: string; categoryIdentifier: string; data: Record<string, string> };
};
const fake = (
  Notifications as unknown as {
    __fake: {
      state: { scheduled: Map<string, Scheduled> };
      reset(): void;
      respond(id: string, action: string, data: unknown): Notifications.NotificationResponse;
    };
  }
).__fake;
const settle = () => act(async () => {});

beforeEach(() => {
  fake.reset();
  resetHandledResponses();
});

async function habitWithReminder(name: string) {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Habits' }));
  await fireEvent.press(screen.getByRole('button', { name: 'New habit' }));
  await fireEvent.changeText(screen.getByLabelText('Name'), name);
  await fireEvent.press(screen.getByRole('radio', { name: 'Remind me' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add habit' }));
  await settle();
}

describe('habit reminder notifications', () => {
  it('schedules the habit’s reminders with its own Mark done button', async () => {
    await habitWithReminder('Stretch');
    const all = [...fake.state.scheduled.values()];
    expect(all.length).toBeGreaterThanOrEqual(6); // today (if before 20:00) and the next 6 days
    expect(all[0].content).toMatchObject({ title: 'Stretch', categoryIdentifier: HABIT_CATEGORY });
    expect(all[0].content.data).toMatchObject({ kind: 'habit' });
  });

  it('Mark done from the notification ticks the habit for that day', async () => {
    await habitWithReminder('Stretch');
    const n = [...fake.state.scheduled.values()][0];
    const data = { ...n.content.data, day: todayLocal() };
    await act(async () => fake.respond(n.identifier, 'done', data));
    await settle();
    expect(screen.getByRole('checkbox', { name: 'Mark Stretch not done today' })).toBeChecked();
    // Today is done, so no reminder is left for today.
    expect([...fake.state.scheduled.keys()].some((k) => k.endsWith(todayLocal()))).toBe(false);
  });

  it('tapping it opens the habit', async () => {
    await habitWithReminder('Stretch');
    const n = [...fake.state.scheduled.values()][0];
    await act(async () =>
      fake.respond(n.identifier, Notifications.DEFAULT_ACTION_IDENTIFIER, n.content.data),
    );
    await settle();
    expect(screen.getByRole('header', { name: 'Stretch' })).toBeOnTheScreen();
  });

  it('task reminder responses still read as before', () => {
    const response = fake.respond('r1', 'done', { taskId: 't1', reminderId: 'r1', signature: 's' });
    expect(intentFor(response)).toEqual({ kind: 'done', taskId: 't1' });
  });
});
