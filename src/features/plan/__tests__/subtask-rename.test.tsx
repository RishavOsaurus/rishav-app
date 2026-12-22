import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

describe('steps', () => {
  it('can be renamed, and refuse an empty name', async () => {
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Move flat');
    await fireEvent.press(screen.getByRole('radio', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Move flat/ }));
    await fireEvent.changeText(screen.getByLabelText('Add a step'), 'Book van');
    await fireEvent(screen.getByLabelText('Add a step'), 'submitEditing');

    await fireEvent.press(screen.getByRole('button', { name: 'Rename Book van' }));
    await fireEvent.changeText(screen.getByLabelText('Rename step'), '   ');
    await fireEvent(screen.getByLabelText('Rename step'), 'submitEditing');
    expect(screen.getByText('Give it a title.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Rename step'), 'Book a big van');
    await fireEvent(screen.getByLabelText('Rename step'), 'submitEditing');
    expect(screen.getByRole('checkbox', { name: 'Book a big van' })).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: 'Book van' })).toBeNull();
  });
});
