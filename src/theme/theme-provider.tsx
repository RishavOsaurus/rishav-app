import { vars } from 'nativewind';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme, View } from 'react-native';

import { resolveScheme, type ThemePreference } from './preference';
import { loadThemePreference, saveThemePreference } from './preference-storage';
import { cssVariablesFor, palette, type ColorScheme, type ColorToken } from './tokens';

export type ThemeContextValue = {
  /** What the owner picked: light, dark or follow the system. */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** The scheme actually drawn right now. */
  scheme: ColorScheme;
  /** Hex values for JS-only consumers (tab bar tint, icons, status bar). */
  colors: Record<ColorToken, string>;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

// Computed once: NativeWind applies these CSS variables to everything below the root view.
const schemeVars = {
  light: vars(cssVariablesFor('light')),
  dark: vars(cssVariablesFor('dark')),
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(loadThemePreference);
  const systemScheme = useColorScheme();
  const scheme = resolveScheme(preference, systemScheme);

  // Native pieces (keyboard, alerts, date pickers) follow the owner's choice too.
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    saveThemePreference(next).catch((error) => {
      console.warn('Could not save the theme choice.', error);
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, setPreference, scheme, colors: palette[scheme] }),
    [preference, setPreference, scheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, schemeVars[scheme]]} className="bg-canvas">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}
