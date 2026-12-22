import { DEFAULT_THEME_PREFERENCE, parseThemePreference, resolveScheme } from '../preference';

describe('parseThemePreference', () => {
  it('defaults to light, per the PRD', () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe('light');
    expect(parseThemePreference(null)).toBe('light');
    expect(parseThemePreference(undefined)).toBe('light');
  });

  it('keeps known values', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
  });

  it('falls back to the default for unknown or corrupted values', () => {
    expect(parseThemePreference('Dark')).toBe('light');
    expect(parseThemePreference('')).toBe('light');
    expect(parseThemePreference('{"theme":"dark"}')).toBe('light');
  });
});

describe('resolveScheme', () => {
  it('uses an explicit choice whatever the device says', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('follows the device when set to system', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
  });

  it('treats an unknown device scheme as light', () => {
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', 'unspecified')).toBe('light');
  });
});
