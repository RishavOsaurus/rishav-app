import { useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar, useCalendarStore, type CalendarKind } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { shouldStackOptions } from './theme-picker';

const options: { value: CalendarKind; label: string }[] = [
  { value: 'bs', label: 'Nepali (BS)' },
  { value: 'ad', label: 'English (AD)' },
];

/** Which calendar dates are shown and picked in. Saved on the device; never changes saved dates. */
export function CalendarPicker() {
  const calendar = useCalendar();
  const setCalendar = useCalendarStore((s) => s.setCalendar);
  const today = useToday();
  const stacked = shouldStackOptions(useWindowDimensions().fontScale);
  return (
    <View className="gap-sm">
      <View accessibilityRole="radiogroup" className={stacked ? 'gap-sm' : 'flex-row gap-sm'}>
        {options.map(({ value, label }) => {
          const selected = calendar === value;
          return (
            <Button
              key={value}
              title={label}
              variant={selected ? 'primary' : 'outline'}
              size={stacked ? 'md' : 'compact'}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setCalendar(value)}
              className={stacked ? undefined : 'flex-1'}
            />
          );
        })}
      </View>
      <ThemedText variant="footnote" tone="muted" className="px-xs">
        {`Today is ${formatDate(today, 'bs', 'dayMonthYear')} · ${formatDate(today, 'ad', 'dayMonthYear')}. Date pickers can switch to the other calendar any time.`}
      </ThemedText>
    </View>
  );
}
