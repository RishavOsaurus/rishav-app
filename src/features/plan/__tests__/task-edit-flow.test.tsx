import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Alert } from 'react-native';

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
    __fake: { state: { scheduled: Map<string, unknown> }; reset(): void };
  }
).__fake;
const settle = () => act(async () => {});

beforeEach(() => fake.reset());

async function taskWithReminder(title: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
  await fireEvent.changeText(screen.getByLabelText('Title'), title);
  await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Pick a time' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
  await settle();
}

describe('editing a task', () => {
  it('discards reminder changes when you leave without saving', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await taskWithReminder('Call the bank');
    await fireEvent.press(screen.getByRole('button', { name: /^Call the bank/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit task' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Delete reminder / }));

    await act(async () => router.back()); // swipe the form away
    await settle();
    expect(screen.getByLabelText(/^Reminders: Today at /)).toBeOnTheScreen();
    expect(fake.state.scheduled.size).toBe(1);
  });

  it('after deleting, returns to where the task was opened from (Home)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await taskWithReminder('Pay rent');
    await fireEvent.press(screen.getByRole('tab', { name: /^Home, tab/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Pay rent/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit task' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete task' }));
    await settle();

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'Nothing due today' })).toBeOnTheScreen();
    expect(fake.state.scheduled.size).toBe(0);
    alert.mockRestore();
  });
});
