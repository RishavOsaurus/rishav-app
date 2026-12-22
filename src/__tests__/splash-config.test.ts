import appJson from '../../app.json';
import { palette } from '../theme/tokens';

describe('splash screen and Android icon', () => {
  const splash = appJson.expo.plugins.find(
    (plugin): plugin is [string, { backgroundColor: string; dark: { backgroundColor: string } }] =>
      Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
  )?.[1];

  it("match the app's canvas in light and dark, not the template blue", () => {
    expect(splash?.backgroundColor).toBe(palette.light.canvas);
    expect(splash?.dark.backgroundColor).toBe(palette.dark.canvas);
    expect(appJson.expo.android.adaptiveIcon.backgroundColor).toBe(palette.light.bar);
  });
});
