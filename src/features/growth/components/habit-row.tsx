import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import { scheduleLabel } from '../domain/schedule';
import type { HabitToday } from '../domain/today';
import type { HabitRow as Habit, HabitSchedule } from '../domain/types';
import { habitHref } from '../routes';

type HabitRowProps = {
  habit: Habit;
  schedule: HabitSchedule;
  today: HabitToday;
  streak: string;
  onToggle: () => void;
  onStep: (delta: 1 | -1) => void;
};

/** One habit: a tick (or a − count + stepper) and its name; tap the name to open it. */
export function HabitRow({ habit, schedule, today, streak, onToggle, onStep }: HabitRowProps) {
  const counted = habit.target > 1;
  const unit = habit.unit ? ` ${habit.unit}` : '';
  const details = [
    counted ? `${today.count} of ${habit.target}${unit}` : null,
    schedule.kind === 'per_week' ? `${today.weekDone} of ${schedule.times} this week` : null,
    streak,
  ].filter(Boolean);

  return (
    <View className="min-h-[64px] flex-row items-center rounded-lg border border-rim bg-surface pr-sm">
      {counted ? null : <Tick done={today.done} name={habit.name} onPress={onToggle} />}
      <Pressable
        onPress={() => router.push(habitHref(habit.id))}
        accessibilityRole="button"
        accessibilityLabel={[
          habit.name,
          today.done ? 'done today' : null,
          ...details,
          scheduleLabel(schedule),
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint="Opens the habit"
        className={`flex-1 gap-xs py-md ${counted ? 'pl-lg' : ''}`}
      >
        <ThemedText weight="medium" numberOfLines={2}>
          {habit.name}
        </ThemedText>
        <ThemedText variant="footnote" tone={today.done ? 'accent' : 'muted'}>
          {details.join(' · ')}
        </ThemedText>
      </Pressable>
      {counted ? <CountStepper habit={habit} count={today.count} onStep={onStep} /> : null}
    </View>
  );
}

function Tick({ done, name, onPress }: { done: boolean; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={done ? `Mark ${name} not done today` : `Mark ${name} done today`}
      accessibilityState={{ checked: done }}
      className="h-[56px] w-[56px] items-center justify-center"
    >
      <View
        className={`h-[26px] w-[26px] items-center justify-center rounded-full border-2 ${
          done ? 'border-accent bg-accent' : 'border-border-strong'
        }`}
      >
        {done ? <Icon name="check" size={14} color={colors['on-accent']} /> : null}
      </View>
    </Pressable>
  );
}

/** − count + for a counted habit. The count never goes below 0. */
export function CountStepper({
  habit,
  count,
  onStep,
}: {
  habit: Pick<Habit, 'name' | 'target' | 'unit'>;
  count: number;
  onStep: (delta: 1 | -1) => void;
}) {
  const { colors } = useTheme();
  const done = count >= habit.target;
  return (
    <View className="flex-row items-center gap-xs">
      <Pressable
        onPress={() => onStep(-1)}
        disabled={count === 0}
        accessibilityRole="button"
        accessibilityLabel={`One less ${habit.name}`}
        accessibilityState={{ disabled: count === 0 }}
        className={`h-[44px] w-[44px] items-center justify-center rounded-full border border-rim ${count === 0 ? 'opacity-45' : ''}`}
      >
        <Icon name="minus" size={18} color={colors.ink} />
      </Pressable>
      <ThemedText
        weight="semibold"
        tone={done ? 'accent' : 'default'}
        className="min-w-[28px] text-center"
        accessibilityLabel={`${count} of ${habit.target}${habit.unit ? ` ${habit.unit}` : ''}`}
        accessibilityLiveRegion="polite"
      >
        {count}
      </ThemedText>
      <Pressable
        onPress={() => onStep(1)}
        accessibilityRole="button"
        accessibilityLabel={`One more ${habit.name}`}
        className={`h-[44px] w-[44px] items-center justify-center rounded-full ${done ? 'bg-accent' : 'border border-rim'}`}
      >
        <Icon name="add" size={18} color={done ? colors['on-accent'] : colors.ink} />
      </Pressable>
    </View>
  );
}
