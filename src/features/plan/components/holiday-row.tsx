import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import type { Holiday } from '@/lib/calendar/holidays';
import { useTheme } from '@/theme';

/** A public holiday on the chosen day, with who it's for when that isn't everyone. */
export function HolidayRow({ holiday }: { holiday: Holiday }) {
  const { colors } = useTheme();
  const who = holiday.only ?? 'Public holiday';
  return (
    <View
      accessible
      accessibilityLabel={`${holiday.name}, ${who}`}
      className="min-h-[52px] flex-row items-center gap-md px-sm"
    >
      <View className="w-[44px] items-center">
        <Icon name="holiday" color={holiday.only ? colors['ink-muted'] : colors.danger} />
      </View>
      <View className="flex-1 gap-[2px]">
        <ThemedText weight="semibold">{holiday.name}</ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {who}
        </ThemedText>
      </View>
    </View>
  );
}
