import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { addDays, todayLocal } from '@/lib/time';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

async function addTask(title: string, when?: 'Today' | 'Tomorrow') {
  await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
  await fireEvent.changeText(screen.getByLabelText('Title'), title);
  if (when) await fireEvent.press(screen.getByRole('radio', { name: when }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
}

describe('Calendar', () => {
  it('marks days with tasks and lists the chosen day', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await addTask('Dentist', 'Tomorrow');
    await fireEvent.press(screen.getByRole('tab', { name: 'Calendar' }));

    expect(screen.getByText('Nothing due this day.')).toBeOnTheScreen();
    const tomorrow = Number(addDays(todayLocal(), 1).slice(8));
    const cell = screen.getAllByRole('button', { name: new RegExp(` ${tomorrow} .*, 1 task$`) })[0];
    await fireEvent.press(cell);
    expect(cell).toBeSelected();
    expect(screen.getByRole('header', { name: 'Tomorrow' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Dentist done' })).toBeOnTheScreen();
  });

  it('adds a task on the chosen day', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Calendar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add a task on this day' }));
    expect(screen.getByRole('radio', { name: 'Today' })).toBeChecked();
  });
});

describe('Home', () => {
  it('shows today’s tasks, or a prompt to add one', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByRole('header', { name: 'Nothing due today' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Pay rent');
    await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByRole('header', { name: '1 task today' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Pay rent done' })).toBeOnTheScreen();
  });
});
