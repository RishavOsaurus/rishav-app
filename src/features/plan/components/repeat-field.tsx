import { Pressable, View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import { weekday, type LocalDate } from '@/lib/time';
import { useTheme } from '@/theme';

import { describeRecurrence } from '../domain/recurrence';
import type { RecurrenceRule } from '../domain/types';

type Kind = 'never' | RecurrenceRule['kind'];
const UNITS: Record<RecurrenceRule['kind'], [string, string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type RepeatFieldProps = {
  rule: RecurrenceRule | null;
  /** The due date; repeating needs one, so choosing a repeat fills in today. */
  dueDate: LocalDate | null;
  onChange: (rule: RecurrenceRule | null) => void;
  /** Always repeats (a bill): no "Never", and no note about ticking off. */
  required?: boolean;
};

export function RepeatField({ rule, dueDate, onChange, required = false }: RepeatFieldProps) {
  const cal = useCalendar();
  const kind: Kind = rule?.kind ?? 'never';

  const choose = (next: Kind) => {
    if (next === 'never') return onChange(null);
    const interval = rule?.interval ?? 1;
    if (next === 'weekly') {
      const day = dueDate ? weekday(dueDate) : 1;
      return onChange({
        kind: 'weekly',
        interval,
        weekdays: rule?.kind === 'weekly' ? rule.weekdays : [day],
      });
    }
    // Monthly and yearly repeats keep a calendar: the Nepali one when it's the owner's.
    const keep =
      rule && (rule.kind === 'monthly' || rule.kind === 'yearly') ? rule.calendar : undefined;
    const calendar =
      rule?.kind === 'monthly' || rule?.kind === 'yearly' ? keep : cal === 'bs' ? 'bs' : undefined;
    onChange(calendar ? { kind: next, interval, calendar } : { kind: next, interval });
  };

  const setCalendar = (next: 'bs' | 'ad') => {
    if (rule?.kind !== 'monthly' && rule?.kind !== 'yearly') return;
    onChange(
      next === 'bs'
        ? { kind: rule.kind, interval: rule.interval, calendar: 'bs' }
        : { kind: rule.kind, interval: rule.interval },
    );
  };

  const setInterval = (interval: number) =>
    rule && onChange({ ...rule, interval: Math.min(365, Math.max(1, interval)) });

  const toggleDay = (day: number) => {
    if (rule?.kind !== 'weekly') return;
    const has = rule.weekdays.includes(day);
    const weekdays = has ? rule.weekdays.filter((d) => d !== day) : [...rule.weekdays, day];
    if (weekdays.length > 0) onChange({ ...rule, weekdays });
  };

  return (
    <View className="gap-md">
      <ChoicePills
        label="Repeat"
        value={kind}
        onChange={choose}
        choices={[
          ...(required ? [] : [{ value: 'never', label: 'Never' } as const]),
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'yearly', label: 'Yearly' },
        ]}
      />
      {rule ? (
        <>
          <View className="flex-row items-center gap-md">
            <ThemedText tone="muted">Every</ThemedText>
            <Stepper
              icon="chevronDown"
              label={`Fewer ${UNITS[rule.kind][1]}`}
              onPress={() => setInterval(rule.interval - 1)}
              disabled={rule.interval <= 1}
            />
            <ThemedText weight="semibold" accessibilityLiveRegion="polite">
              {`${rule.interval} ${UNITS[rule.kind][rule.interval === 1 ? 0 : 1]}`}
            </ThemedText>
            <Stepper
              icon="chevronUp"
              label={`More ${UNITS[rule.kind][1]}`}
              onPress={() => setInterval(rule.interval + 1)}
            />
          </View>
          {rule.kind === 'monthly' || rule.kind === 'yearly' ? (
            <ChoicePills
              label="Repeat by"
              value={rule.calendar === 'bs' ? 'bs' : 'ad'}
              onChange={setCalendar}
              choices={[
                { value: 'bs', label: 'Nepali months' },
                { value: 'ad', label: 'English months' },
              ]}
            />
          ) : null}
          {rule.kind === 'weekly' ? (
            <View className="flex-row flex-wrap gap-xs" accessibilityLabel="Repeat on">
              {DAYS.map((day) => {
                const on = rule.weekdays.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    accessibilityRole="checkbox"
                    accessibilityLabel={DAY_NAMES[day]}
                    accessibilityState={{ checked: on }}
                    className={`h-[44px] w-[44px] items-center justify-center rounded-full ${on ? 'bg-accent' : 'border border-rim'}`}
                  >
                    <ThemedText
                      variant="subhead"
                      weight="semibold"
                      tone={on ? 'on-accent' : 'muted'}
                    >
                      {DAY_NAMES[day].slice(0, 2)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <ThemedText variant="footnote" tone="muted">
            {required
              ? `${describeRecurrence(rule)}.`
              : `${describeRecurrence(rule)}. Ticking it off creates the next one.`}
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

function Stepper({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'chevronUp' | 'chevronDown';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      className={`h-[44px] w-[44px] items-center justify-center rounded-full border border-rim ${disabled ? 'opacity-45' : ''}`}
    >
      <Icon name={icon} size={18} color={colors.ink} />
    </Pressable>
  );
}
