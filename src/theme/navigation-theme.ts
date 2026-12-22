import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';

import type { ColorScheme, ColorToken } from './tokens';

/** Maps our tokens onto the navigator's theme (headers, tab bar, screen backgrounds). */
export function navigationThemeFor(scheme: ColorScheme, colors: Record<ColorToken, string>): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.canvas,
      card: colors.canvas, // header blends into the page background
      text: colors.ink,
      border: colors.border,
      notification: colors.danger,
    },
  };
}
