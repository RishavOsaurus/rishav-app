import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { datesBetween } from '@/features/people/domain/annual';
import { createPerson } from '@/features/people/data/people-repo';
import { personInputSchema } from '@/features/people/domain/schema';
import { getAppDb } from '@/lib/db/app-db';
import { migrations } from '@/lib/db/migrations';
import { notifyLocalChange } from '@/lib/local-changes';
import { localDateTimeToIso, todayLocal } from '@/lib/time';

import { createTestDb } from '../../../../jest/sqlite-node';
import { createTask, doneTaskCountsByDay, listDoneOn, setTaskDone } from '../data/tasks-repo';
import { dayMarks } from '../domain/day-marks';
import { taskInputSchema } from '../domain/schema';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

describe('finished-task counts', () => {
  it('match the list shown for each day', async () => {
    const db = await createTestDb(migrations);
    const add = async (title: string, due: string | null, done: [string, string] | null) => {
      const task = await createTask(db, taskInputSchema.parse({ title, due_date: due }));
      if (done) await setTaskDone(db, task.id, true, new Date(localDateTimeToIso(...done)));
    };
    await add('early', '2026-12-18', ['2026-12-16', '09:00']); // on both days
    await add('same day', '2026-12-18', ['2026-12-18', '23:59']); // once
    await add('no date', null, ['2026-12-20', '00:00']);
    await add('open', '2026-12-18', null);
    await add('outside', '2026-11-01', ['2026-11-01', '10:00']);

    const counts = await doneTaskCountsByDay(db, '2026-12-16', '2026-12-20');
    expect(counts).toEqual({ '2026-12-16': 1, '2026-12-18': 2, '2026-12-20': 1 });
    for (const [day, n] of Object.entries(counts))
      expect(await listDoneOn(db, day)).toHaveLength(n);
  });
});

describe('yearly dates in a range', () => {
  const date = (extra: object) => ({
    calendar: 'ad' as const,
    month: 1,
    day: 5,
    year: null,
    ...extra,
  });
  it('finds past and future ones, across a new year, in both calendars', () => {
    const ad = date({ year: 1996 });
    const bs = date({ calendar: 'bs', month: 9, day: 1 }); // 1 Poush
    const found = datesBetween([ad, bs], '2026-12-01', '2027-01-31');
    expect(found).toEqual({
      '2027-01-05': [{ item: ad, years: 31 }],
      '2026-12-16': [{ item: bs, years: null }],
    });
  });
  it('shows nothing before the year someone was born', () => {
    const baby = date({ year: 2026 });
    expect(datesBetween([baby], '2025-01-01', '2025-01-31')).toEqual({});
    expect(datesBetween([baby], '2026-01-01', '2026-01-31')).toEqual({
      '2026-01-05': [{ item: baby, years: null }],
    });
  });
});

describe('day marks', () => {
  it('leaves plain days out and says who a partial holiday is for', () => {
    const marks = dayMarks(['2026-12-23', '2026-12-25', '2027-02-11'], {
      open: { '2026-12-25': 2 },
      done: {},
      people: { '2026-12-25': [{ item: { name: 'Sita', kind: 'birthday', label: null } }] },
    });
    expect(marks).toEqual({
      '2026-12-25': {
        open: 2,
        done: 0,
        people: ['Sita, Birthday'],
        holidays: ['Christmas Day'],
        dayOff: true,
      },
      '2027-02-11': {
        open: 0,
        done: 0,
        people: [],
        holidays: ['Basanta Panchami (Schools and colleges)'],
        dayOff: false,
      },
    });
  });
});

describe('the Calendar tab', () => {
  it('shows a birthday and a finished task on their day', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    const today = todayLocal();
    const [, month, day] = today.split('-').map(Number);
    await createPerson(
      getAppDb(),
      personInputSchema(today).parse({ name: 'Sita', birthday: { month, day, year: 1996 } }),
    );
    const task = await createTask(
      getAppDb(),
      taskInputSchema.parse({ title: 'Water plants', due_date: today }),
    );
    await setTaskDone(getAppDb(), task.id, true);
    await act(async () => notifyLocalChange());

    await fireEvent.press(screen.getByRole('tab', { name: 'Calendar' }));
    const age = Number(today.slice(0, 4)) - 1996;
    expect(
      await screen.findByRole('button', { name: `Sita, Birthday · Turns ${age}` }),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', { name: /, today, .*Sita, Birthday, 1 done$/ }),
    ).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: `Sita, Birthday · Turns ${age}` }));
    expect(screen.getByRole('header', { name: 'Sita' })).toBeOnTheScreen();
  });
});
