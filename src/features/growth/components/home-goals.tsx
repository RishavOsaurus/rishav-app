import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { useToday } from '@/lib/use-today';

import { useGoals } from '../hooks/use-growth';
import { goalGroup } from '../screens/goals-view';
import { GoalCard } from './goal-card';

/** Home's goals block: this month's active goals and their progress. */
export function HomeGoals() {
  const today = useToday();
  const { data: goals = [], isPending } = useGoals('active');
  if (isPending) return null;
  const month = goals.filter((g) => goalGroup(g, today) === 'month');

  return (
    <View className="gap-sm">
      <ThemedText variant="headline" accessibilityRole="header">
        This month’s goals
      </ThemedText>
      {month.length === 0 ? (
        <Card className="gap-md">
          <ThemedText tone="muted">No goals for this month yet.</ThemedText>
          <Button title="Set a goal" variant="secondary" onPress={() => router.push('/goal/new')} />
        </Card>
      ) : (
        month.map((g) => <GoalCard key={g.id} goal={g} />)
      )}
    </View>
  );
}
