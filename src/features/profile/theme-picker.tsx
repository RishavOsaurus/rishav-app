import { useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { useTheme, type ThemePreference } from '@/theme';

const options: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** With very large text, three pills side by side would squeeze their labels; stack them. */
export const STACK_ABOVE_FONT_SCALE = 1.3;
export const shouldStackOptions = (fontScale: number) => fontScale > STACK_ABOVE_FONT_SCALE;

/** Light / Dark / System, saved on the device and restored on launch. */
export function ThemePicker() {
  const { preference, setPreference } = useTheme();
  const stacked = shouldStackOptions(useWindowDimensions().fontScale);
  return (
    <View className="gap-sm">
      <View accessibilityRole="radiogroup" className={stacked ? 'gap-sm' : 'flex-row gap-sm'}>
        {options.map(({ value, label }) => {
          const selected = preference === value;
          return (
            <Button
              key={value}
              title={label}
              variant={selected ? 'primary' : 'outline'}
              // Three side by side: the wide padding left "System" no room and it wrapped.
              size={stacked ? 'md' : 'compact'}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setPreference(value)}
              className={stacked ? undefined : 'flex-1'}
            />
          );
        })}
      </View>
      <ThemedText variant="footnote" tone="muted" className="px-xs">
        System follows your phone&apos;s light or dark setting.
      </ThemedText>
    </View>
  );
}
