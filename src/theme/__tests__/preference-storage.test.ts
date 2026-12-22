import Storage from 'expo-sqlite/kv-store';

import { loadThemePreference, saveThemePreference } from '../preference-storage';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemAsync: jest.fn() },
}));

const mockStorage = Storage as unknown as {
  getItemSync: jest.Mock;
  setItemAsync: jest.Mock;
};

describe('theme preference storage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the saved preference', () => {
    mockStorage.getItemSync.mockReturnValue('dark');
    expect(loadThemePreference()).toBe('dark');
  });

  it('returns the default when nothing is saved', () => {
    mockStorage.getItemSync.mockReturnValue(null);
    expect(loadThemePreference()).toBe('light');
  });

  it('returns the default instead of crashing when storage fails', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockStorage.getItemSync.mockImplementation(() => {
      throw new Error('disk error');
    });
    expect(loadThemePreference()).toBe('light');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('saves the preference under a stable key', async () => {
    await saveThemePreference('system');
    expect(mockStorage.setItemAsync).toHaveBeenCalledWith('theme-preference', 'system');
  });
});
