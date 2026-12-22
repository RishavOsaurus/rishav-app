import * as Notifications from 'expo-notifications';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import { getAppDb } from '@/lib/db/app-db';
import { intentFor, resetHandledResponses } from '@/lib/notifications/actions';
import { notifyLocalChange } from '@/lib/local-changes';
import { addDays, parts, todayLocal } from '@/lib/time';

import { createPerson } from '../data/people-repo';
import { personInputSchema } from '../domain/schema';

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
  content: { title: string; categoryIdentifier?: string; data: Record<string, string> };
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

describe('birthday notifications', () => {
  it('schedules a birthday in a few days, and tapping it opens the person', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await settle();
    const [, m, d] = parts(addDays(todayLocal(), 3));
    await createPerson(
      getAppDb(),
      personInputSchema(todayLocal()).parse({ name: 'Sita', birthday: { month: m, day: d } }),
    );
    await act(async () => notifyLocalChange());
    await settle();

    const ours = [...fake.state.scheduled.values()].filter((n) => n.content.title === 'Sita');
    expect(ours).toHaveLength(2);
    expect(ours[0].content.categoryIdentifier).toBeUndefined();
    expect(ours[0].content.data).toMatchObject({ kind: 'person' });

    await act(async () =>
      fake.respond(
        ours[0].identifier,
        Notifications.DEFAULT_ACTION_IDENTIFIER,
        ours[0].content.data,
      ),
    );
    await settle();
    expect(screen.getByRole('header', { name: 'Sita' })).toBeOnTheScreen();
  });

  it('reads a person response as opening the person', () => {
    const response = fake.respond('date-x', Notifications.DEFAULT_ACTION_IDENTIFIER, {
      kind: 'person',
      personId: 'p1',
      reminderId: 'date-x',
      signature: 's',
    });
    expect(intentFor(response)).toEqual({ kind: 'open-person', personId: 'p1' });
  });
});
