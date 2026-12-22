import Storage from 'expo-sqlite/kv-store';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Appearance, Pressable, Text } from 'react-native';

import { ThemeProvider } from '../theme-provider';
import { palette } from '../tokens';
import { useTheme } from '../use-theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemAsync: jest.fn(async () => {}) },
}));

const mockStorage = Storage as unknown as { getItemSync: jest.Mock; setItemAsync: jest.Mock };

function Probe() {
  const { preference, scheme, colors, setPreference } = useTheme();
  return (
    <>
      <Text>{`${preference}/${scheme}/${colors.canvas}`}</Text>
      <Pressable accessibilityRole="button" onPress={() => setPreference('dark')}>
        <Text>Go dark</Text>
      </Pressable>
    </>
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts in the light theme when nothing is saved', async () => {
    mockStorage.getItemSync.mockReturnValue(null);
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`light/light/${palette.light.canvas}`)).toBeOnTheScreen();
  });

  it('restores a saved choice on start', async () => {
    mockStorage.getItemSync.mockReturnValue('dark');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`dark/dark/${palette.dark.canvas}`)).toBeOnTheScreen();
  });

  it('switches, saves the choice and tells native UI', async () => {
    mockStorage.getItemSync.mockReturnValue(null);
    const setScheme = jest.spyOn(Appearance, 'setColorScheme');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Go dark' }));
    expect(screen.getByText(`dark/dark/${palette.dark.canvas}`)).toBeOnTheScreen();
    expect(mockStorage.setItemAsync).toHaveBeenCalledWith('theme-preference', 'dark');
    expect(setScheme).toHaveBeenLastCalledWith('dark');
  });

  it('refuses to be used outside the provider', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<Probe />)).rejects.toThrow(
      'useTheme must be used inside <ThemeProvider>.',
    );
    error.mockRestore();
  });
});
