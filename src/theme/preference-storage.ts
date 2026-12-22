import Storage from 'expo-sqlite/kv-store';

import { parseThemePreference, type ThemePreference } from './preference';

const KEY = 'theme-preference';

/**
 * Sync read so the first frame already has the right theme (no light flash
 * for a dark-theme owner). A storage failure falls back to the default theme
 * rather than blocking the app.
 */
export function loadThemePreference(): ThemePreference {
  try {
    return parseThemePreference(Storage.getItemSync(KEY));
  } catch (error) {
    console.warn('Could not read the saved theme; using the default.', error);
    return parseThemePreference(null);
  }
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  await Storage.setItemAsync(KEY, preference);
}
