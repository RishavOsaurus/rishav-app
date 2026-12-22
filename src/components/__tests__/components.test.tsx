import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { TextField } from '../text-field';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('Button', () => {
  it('is announced as a button and calls onPress', async () => {
    const onPress = jest.fn();
    await wrap(<Button title="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps its label and reports busy while loading, and ignores presses', async () => {
    const onPress = jest.fn();
    await wrap(<Button title="Save" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('is labelled and shows the error message', async () => {
    await wrap(<TextField label="Email" error="That email looks wrong." />);
    expect(screen.getByLabelText('Email')).toBeOnTheScreen();
    expect(screen.getByText('That email looks wrong.')).toBeOnTheScreen();
  });

  it('shows the hint when there is no error', async () => {
    await wrap(<TextField label="Name" hint="Shown in your greeting." />);
    expect(screen.getByText('Shown in your greeting.')).toBeOnTheScreen();
  });
});

describe('EmptyState', () => {
  it('names the section with a heading and explains it', async () => {
    await wrap(<EmptyState title="Nothing planned yet" description="Tasks will live here." />);
    expect(screen.getByRole('header', { name: 'Nothing planned yet' })).toBeOnTheScreen();
    expect(screen.getByText('Tasks will live here.')).toBeOnTheScreen();
  });
});
