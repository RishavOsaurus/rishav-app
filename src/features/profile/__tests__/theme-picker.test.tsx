import { shouldStackOptions } from '../theme-picker';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

describe('theme options with large text', () => {
  it.each([
    [0.85, false],
    [1, false],
    [1.3, false],
    [1.35, true],
    [2, true],
    [3.1, true],
  ])('text size ×%d → stacked: %s', (fontScale, stacked) => {
    expect(shouldStackOptions(fontScale)).toBe(stacked);
  });
});
