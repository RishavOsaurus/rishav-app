import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { HabitRow } from '../components/habit-row';
import { rulesOf } from '../data/habits-repo';
import { streakLabel, streaks } from '../domain/streaks';
import { habitToday } from '../domain/today';
import type { HabitRow as Habit } from '../domain/types';
import { useHabitActions } from '../hooks/use-habit-actions';
import { useHabitsOverview } from '../hooks/use-growth';

export type HabitLine = {
  habit: Habit;
  rules: ReturnType<typeof rulesOf>;
  today: ReturnType<typeof habitToday>;
  streak: string;
};

/** Each habit's standing today, for the Habits view and Home. */
export function useHabitLines() {
  const { data, isPending } = useHabitsOverview();
  const today = useToday();
  const lines: HabitLine[] = (data?.habits ?? []).map((habit) => {
    const logs = data?.logs.get(habit.id) ?? new Map<string, number>();
    const rules = rulesOf(habit, logs);
    const s = streaks(rules, logs, today);
    return {
      habit,
      rules,
      today: habitToday(rules, logs, today),
      streak: streakLabel(s.current, s.unit),
    };
  });
  return { lines, isPending, today };
}

export function HabitsView() {
  const { colors } = useTheme();
  const { lines, isPending, today } = useHabitLines();
  const actions = useHabitActions(today);
  const [showArchived, setShowArchived] = useState(false);
  if (isPending) return null;

  const live = lines.filter((l) => l.habit.archived_at === null);
  const due = live.filter((l) => l.today.due);
  const notToday = live.filter((l) => !l.today.due && !l.today.paused);
  const paused = live.filter((l) => l.today.paused);
  const archived = lines.filter((l) => l.habit.archived_at !== null);
  const doneCount = due.filter((l) => l.today.done).length;

  const group = (title: string, items: HabitLine[], trailing?: string) =>
    items.length === 0 ? null : (
      <View className="gap-sm">
        <ThemedText variant="headline" accessibilityRole="header">
          {title}
          {trailing ? (
            <ThemedText variant="headline" tone="faint">{`  ${trailing}`}</ThemedText>
          ) : null}
        </ThemedText>
        {items.map((l) => (
          <HabitRow
            key={l.habit.id}
            habit={l.habit}
            schedule={l.rules.schedule}
            today={l.today}
            streak={l.streak}
            onToggle={() => actions.toggle(l.habit)}
            onStep={(delta) => actions.step(l.habit, delta)}
          />
        ))}
      </View>
    );

  if (live.length === 0 && archived.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          icon={<Icon name="habit" color={colors.ink} size={26} />}
          title="No habits yet"
          description="Small things you want to do regularly, like reading or a walk. Tick them off and watch the streak grow."
        >
          <Button
            title="Add a habit"
            variant="secondary"
            onPress={() => router.push('/habit/new')}
          />
        </EmptyState>
      </Card>
    );
  }

  return (
    <View className="gap-2xl">
      {due.length === 0 && live.length > 0 ? (
        <Card>
          <ThemedText tone="muted">Nothing due today. Enjoy the rest.</ThemedText>
        </Card>
      ) : null}
      {group('Today', due, `${doneCount} of ${due.length} done`)}
      {group('Not today', notToday)}
      {group('Paused', paused)}
      {archived.length > 0 ? (
        <Button
          title={showArchived ? 'Hide archived habits' : `Archived habits (${archived.length})`}
          variant="ghost"
          onPress={() => setShowArchived((v) => !v)}
        />
      ) : null}
      {showArchived ? group('Archived', archived) : null}
    </View>
  );
}
