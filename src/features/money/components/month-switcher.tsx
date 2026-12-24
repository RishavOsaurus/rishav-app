import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { monthTitle, shiftMonth, type MonthRef } from '@/lib/calendar/month';

type MonthSwitcherProps = {
  month: MonthRef;
  /** How many months before this one; 0 is this month, the latest there is. */
  back: number;
  onChange: (back: number) => void;
};

export function MonthSwitcher({ month, back, onChange }: MonthSwitcherProps) {
  return (
    <View className="flex-row items-center justify-between">
      <IconButton
        icon="chevronLeft"
        label="Previous month"
        disabled={!shiftMonth(month, -1)}
        onPress={() => onChange(back + 1)}
      />
      <ThemedText
        variant="headline"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        className="flex-1 text-center"
      >
        {monthTitle(month)}
      </ThemedText>
      <IconButton
        icon="chevronRight"
        label="Next month"
        disabled={back === 0}
        onPress={() => onChange(back - 1)}
      />
    </View>
  );
}
