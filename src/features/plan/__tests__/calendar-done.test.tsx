import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { migrations } from '@/lib/db/migrations';
import { addDays, localDateTimeToIso, todayLocal } from '@/lib/time';

import { createTestDb } from '../../../../jest/sqlite-node';
import { createTask, listDoneOn, setTaskDone } from '../data/tasks-repo';
import { taskInputSchema } from '../domain/schema';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

describe('finished tasks on a calendar day', () => {
  it('lists tasks due that day or ticked off that day, newest first', async () => {
    const db = await createTestDb(migrations);
    const due = await createTask(
      db,
      taskInputSchema.parse({ title: 'Due Friday', due_date: '2026-12-18' }),
    );
    const anytime = await createTask(db, taskInputSchema.parse({ title: 'No date' }));
    await createTask(db, taskInputSchema.parse({ title: 'Still open', due_date: '2026-12-18' }));
    await setTaskDone(db, due.id, true, new Date(localDateTimeToIso('2026-12-16', '09:00')));
    await setTaskDone(db, anytime.id, true, new Date(localDateTimeToIso('2026-12-18', '20:00')));

    expect((await listDoneOn(db, '2026-12-18')).map((t) => t.title)).toEqual([
      'No date',
      'Due Friday',
    ]);
    expect((await listDoneOn(db, '2026-12-16')).map((t) => t.title)).toEqual(['Due Friday']);
    expect(await listDoneOn(db, '2026-12-17')).toEqual([]);
  });

  it('shows them under "Done" when a day is chosen', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Water plants');
    await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Water plants done' }));

    await fireEvent.press(screen.getByRole('tab', { name: 'Calendar' }));
    expect(screen.getByRole('header', { name: /^Done\s+1/ })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Water plants not done' })).toBeChecked();
    expect(screen.getByText('Nothing left to do this day.')).toBeOnTheScreen();
    expect(addDays(todayLocal(), 0)).toBe(todayLocal());
  });
});
