import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { addDays, parts, todayLocal } from '@/lib/time';

import { createPerson } from '../data/people-repo';
import { personInputSchema } from '../domain/schema';
import { personHref } from '../routes';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const settle = () => act(async () => {});
const go = (href: Parameters<typeof router.push>[0]) => act(async () => router.push(href));

async function seed(input: object) {
  return createPerson(getAppDb(), personInputSchema(todayLocal()).parse(input));
}

/** Opens Plan first, so Home and People load fresh data when they're opened. */
async function start() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await settle();
}

describe('People screens', () => {
  it('Home invites to add someone; adding one opens their page', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await settle();
    expect(screen.getByRole('header', { name: 'Upcoming birthdays' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add someone' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    expect(screen.getByText('Give them a name.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Sita Rai');
    await fireEvent.changeText(screen.getByLabelText('Relationship (optional)'), 'Cousin');
    await fireEvent.press(screen.getByRole('radio', { name: 'Family' }));
    await fireEvent.changeText(screen.getByLabelText('Phone'), '+977 980 000 0000');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not an email');
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    expect(screen.getByText('That doesn’t look like an email address.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Email'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Add birthday' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await settle();

    expect(screen.getByRole('header', { name: 'Sita Rai' })).toBeOnTheScreen();
    expect(screen.getByText('Cousin · Family')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Call Sita Rai' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Email Sita Rai' })).toBeNull();
    expect(screen.getByText('Birthday')).toBeOnTheScreen();
  });

  it('searches by name or relationship and filters by group', async () => {
    await start();
    await seed({ name: 'Asha', relationship: 'Cousin', category: 'family' });
    await seed({ name: 'Bikash', category: 'work' });
    await seed({ name: 'Chandra', relationship: 'Neighbour' });
    await go('/people');
    await settle();
    expect(screen.getByText('Asha')).toBeOnTheScreen();
    expect(screen.getByText('Bikash')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Search'), 'cou');
    expect(screen.getByText('Asha')).toBeOnTheScreen();
    expect(screen.queryByText('Bikash')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search'), '');
    await fireEvent.press(screen.getByRole('radio', { name: 'Work' }));
    expect(screen.getByText('Bikash')).toBeOnTheScreen();
    expect(screen.queryByText('Asha')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search'), 'zz');
    expect(screen.getByText('No one matches that.')).toBeOnTheScreen();
  });

  it('notes when they last talked', async () => {
    await start();
    const p = await seed({ name: 'Mum' });
    await go(personHref(p.id));
    await settle();
    expect(screen.getByText('Not noted yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Talked today' }));
    await settle();
    expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Talked today' })).toBeDisabled();
  });

  it('adds, switches off and deletes an anniversary', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    await start();
    const p = await seed({ name: 'Mum' });
    await go(personHref(p.id));
    await settle();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Add an anniversary or other date for Mum' }),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Other date' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add date' }));
    expect(screen.getByText('Give the date a name.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Anniversary' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add date' }));
    await settle();

    expect(screen.getByRole('header', { name: 'Mum' })).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: /^Anniversary, / });
    await fireEvent(screen.getByLabelText('Remind me about anniversary'), 'valueChange', false);
    await settle();
    expect(screen.getByLabelText('Remind me about anniversary')).toHaveProp('value', false);

    await fireEvent.press(row);
    alert.mockImplementationOnce((_t, _m, buttons) => {
      void buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Delete date' }));
    await settle();
    expect(screen.getByText('No birthday or dates yet.')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('deletes a person from their edit screen', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      void buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await start();
    const p = await seed({ name: 'Old friend' });
    await go('/people');
    await go(personHref(p.id));
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Old friend' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete person' }));
    await settle();
    expect(screen.getByRole('header', { name: 'No one here yet' })).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('Home lists birthdays coming up, and See all opens People', async () => {
    await start();
    const soon = addDays(todayLocal(), 5);
    const [y, m, d] = parts(soon);
    await seed({ name: 'Sita', birthday: { month: m, day: d, year: y - 30 } });
    await seed({ name: 'Far away', birthday: { month: m, day: d, year: null } });
    const later = parts(addDays(todayLocal(), 60));
    await seed({ name: 'Not yet', birthday: { month: later[1], day: later[2] } });
    await go('/');
    await settle();

    expect(
      screen.getByRole('button', { name: new RegExp(`^Sita, Birthday · Turns 30, .* in 5 days$`) }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Far away, Birthday, / })).toBeOnTheScreen();
    expect(screen.queryByText('Not yet')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'See all people' }));
    await settle();
    expect(screen.getByRole('header', { name: 'Coming up' })).toBeOnTheScreen();
    expect(screen.getByText('Not yet')).toBeOnTheScreen();
  });
});
