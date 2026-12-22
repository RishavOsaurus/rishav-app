import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

import { GoalCard } from '../components/goal-card';
import { useGoals } from '../hooks/use-growth';

/** Achieved and dropped goals, most recently finished first. */
export function GoalsHistoryScreen() {
  const { data: goals = [], isPending } = useGoals('finished');
  if (isPending) return <Screen>{null}</Screen>;
  return (
    <Screen>
      {goals.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            title="No finished goals yet"
            description="Goals you mark achieved or drop are kept here."
          />
        </Card>
      ) : (
        goals.map((g) => <GoalCard key={g.id} goal={g} />)
      )}
    </Screen>
  );
}
