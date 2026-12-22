import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';

import { resetHandledResponses } from '@/lib/notifications/actions';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const fake = (
  Notifications as unknown as {
    __fake: {
      state: {
        lastResponse: unknown;
        scheduled: Map<string, { identifier: string; content: { data: object } }>;
      };
      reset(): void;
      respond(id: string, action: string, data: unknown): void;
    };
  }
).__fake;

beforeEach(() => fake.reset());

describe('a notification response handled live', () => {
  it('is cleared so the next launch does not act on it again', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Stretch');
    await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pick a time' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    await act(async () => {});
    const [n] = [...fake.state.scheduled.values()];

    await act(async () => fake.respond(n.identifier, 'done', n.content.data));
    await act(async () => {});
    // A new launch would not remember what this one handled.
    resetHandledResponses();
    expect(fake.state.lastResponse).toBeNull();
  });
});
