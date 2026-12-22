import * as Contacts from 'expo-contacts';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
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
  Contacts as unknown as {
    __fake: { reset(): void; pick(details: unknown): void; deny(): void };
  }
).__fake;
const settle = () => act(async () => {});

beforeEach(() => fake.reset());

async function openNewPerson() {
  await renderRouter('./src/app', { initialUrl: '/person/new' });
  await settle();
}

describe('Pick from contacts', () => {
  it('fills the form from the chosen contact, still editable before saving', async () => {
    fake.pick({
      fullName: 'Test Person',
      phones: [{ number: '+977 9800000001' }],
      emails: [{ address: 'test.person@example.com' }],
      birthday: { day: 14, month: 3, year: 1996 },
    });
    await openNewPerson();
    await fireEvent.press(screen.getByRole('button', { name: 'Pick from contacts' }));
    await settle();

    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Test Person');
    expect(screen.getByLabelText('Phone')).toHaveDisplayValue('+977 9800000001');
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('test.person@example.com');
    expect(screen.getByLabelText('Date: year unknown')).toHaveProp('value', false);

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Test');
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await settle();
    expect(screen.getByRole('header', { name: 'Test' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Birthday, 14 Mar 1996 · Turns / }),
    ).toBeOnTheScreen();
  });

  it('leaves the form as it was when the picker is cancelled', async () => {
    await openNewPerson();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Typed');
    await fireEvent.press(screen.getByRole('button', { name: 'Pick from contacts' }));
    await settle();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Typed');
    expect(screen.getByRole('button', { name: 'Add birthday' })).toBeOnTheScreen();
  });

  it('explains how to allow Contacts when it was refused, and the form still works', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    fake.deny();
    await openNewPerson();
    await fireEvent.press(screen.getByRole('button', { name: 'Pick from contacts' }));
    await settle();
    expect(alert).toHaveBeenCalledWith(
      'Contacts not allowed',
      'To pick from contacts, allow Contacts for this app in Settings. You can still type them in.',
    );
    expect(Contacts.Contact.presentPicker).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Typed');
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await settle();
    expect(screen.getByRole('header', { name: 'Typed' })).toBeOnTheScreen();
    alert.mockRestore();
  });
});
