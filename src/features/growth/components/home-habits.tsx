import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import { useHabitActions } from '../hooks/use-habit-actions';
import { useHabitLines } from '../screens/habits-view';
import { HabitRow } from './habit-row';

/** Home's habits block: today's due habits, tickable in place. */
export function HomeHabits() {
  const { colors } = useTheme();
  const { lines, isPending, today } = useHabitLines();
  const actions = useHabitActions(today);
  if (isPending) return null;

  const live = lines.filter((l) => l.habit.archived_at === null);
  const due = live.filter((l) => l.today.due);

  if (live.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          icon={<Icon name="habit" color={colors.ink} size={26} />}
          title="No habits yet"
          description="Things you want to do regularly will show up here each day to tick off."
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
  if (due.length === 0) {
    return (
      <View className="gap-sm">
        <ThemedText variant="headline" accessibilityRole="header">
          Habits
        </ThemedText>
        <Card>
          <ThemedText tone="muted">No habits due today.</ThemedText>
        </Card>
      </View>
    );
  }

  const done = due.filter((l) => l.today.done).length;
  return (
    <View className="gap-sm">
      <ThemedText variant="headline" accessibilityRole="header">
        Habits
        <ThemedText variant="headline" tone={done === due.length ? 'accent' : 'faint'}>
          {`  ${done} of ${due.length} done`}
        </ThemedText>
      </ThemedText>
      {due.map((l) => (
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
}
