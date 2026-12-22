import { Pressable, View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import { scheduleLabel } from '../domain/schedule';
import type { HabitSchedule } from '../domain/types';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

/** Every day, chosen days, or a number of times a week. */
export function ScheduleField({
  value,
  onChange,
}: {
  value: HabitSchedule;
  onChange: (value: HabitSchedule) => void;
}) {
  const { colors } = useTheme();

  const toggleDay = (day: number) => {
    if (value.kind !== 'weekdays') return;
    const has = value.days.includes(day);
    const days = has ? value.days.filter((d) => d !== day) : [...value.days, day];
    if (days.length > 0) onChange({ kind: 'weekdays', days });
  };

  return (
    <View className="gap-md">
      <ChoicePills
        label="How often"
        value={value.kind}
        onChange={(kind) =>
          onChange(
            kind === 'daily'
              ? { kind }
              : kind === 'weekdays'
                ? { kind, days: [1, 2, 3, 4, 5] }
                : { kind, times: 3 },
          )
        }
        choices={[
          { value: 'daily', label: 'Every day' },
          { value: 'weekdays', label: 'Some days' },
          { value: 'per_week', label: 'Times a week' },
        ]}
      />
      {value.kind === 'weekdays' ? (
        <View className="flex-row flex-wrap gap-xs" accessibilityLabel="On these days">
          {MONDAY_FIRST.map((day) => {
            const on = value.days.includes(day);
            return (
              <Pressable
                key={day}
                onPress={() => toggleDay(day)}
                accessibilityRole="checkbox"
                accessibilityLabel={DAY_NAMES[day]}
                accessibilityState={{ checked: on }}
                className={`h-[44px] w-[44px] items-center justify-center rounded-full ${on ? 'bg-accent' : 'border border-rim'}`}
              >
                <ThemedText variant="subhead" weight="semibold" tone={on ? 'on-accent' : 'muted'}>
                  {DAY_NAMES[day].slice(0, 2)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {value.kind === 'per_week' ? (
        <View className="flex-row items-center gap-md">
          <Pressable
            onPress={() => onChange({ kind: 'per_week', times: value.times - 1 })}
            disabled={value.times <= 1}
            accessibilityRole="button"
            accessibilityLabel="Fewer times a week"
            accessibilityState={{ disabled: value.times <= 1 }}
            className={`h-[44px] w-[44px] items-center justify-center rounded-full border border-rim ${value.times <= 1 ? 'opacity-45' : ''}`}
          >
            <Icon name="minus" size={18} color={colors.ink} />
          </Pressable>
          <ThemedText weight="semibold" accessibilityLiveRegion="polite">
            {scheduleLabel(value)}
          </ThemedText>
          <Pressable
            onPress={() => onChange({ kind: 'per_week', times: value.times + 1 })}
            disabled={value.times >= 7}
            accessibilityRole="button"
            accessibilityLabel="More times a week"
            accessibilityState={{ disabled: value.times >= 7 }}
            className={`h-[44px] w-[44px] items-center justify-center rounded-full border border-rim ${value.times >= 7 ? 'opacity-45' : ''}`}
          >
            <Icon name="add" size={18} color={colors.ink} />
          </Pressable>
        </View>
      ) : null}
      {value.kind === 'per_week' ? (
        <ThemedText variant="footnote" tone="muted">
          Any days you like. The streak counts weeks that reach the number.
        </ThemedText>
      ) : null}
    </View>
  );
}
