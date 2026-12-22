import type { ColorScheme } from './tokens';

/** What the owner picked in Profile. Light is the default (PRD §15). */
export type ThemePreference = 'light' | 'dark' | 'system';

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

/** Reads a stored value safely: anything unknown falls back to the default. */
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : DEFAULT_THEME_PREFERENCE;
}

/** The scheme to draw with, given the preference and what the device reports. */
export function resolveScheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ColorScheme {
  if (preference !== 'system') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}
