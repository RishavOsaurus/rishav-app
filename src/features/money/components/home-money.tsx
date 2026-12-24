import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';

import { useAccounts, useMonthBack, useMonthMoney } from '../hooks/use-money';
import { newAccountHref } from '../routes';
import { MonthFigures } from './month-figures';

/** Home's money block: this month so far. */
export function HomeMoney() {
  const { data: accounts } = useAccounts();
  const { summary, isPending } = useMonthMoney(useMonthBack(0));
  if (!accounts || isPending) return null;

  return (
    <View className="gap-sm">
      <ThemedText variant="headline" accessibilityRole="header">
        Money this month
      </ThemedText>
      {accounts.length === 0 ? (
        <Card className="gap-md">
          <ThemedText tone="muted">See what comes in and where it goes.</ThemedText>
          <Button
            title="Add an account"
            variant="secondary"
            onPress={() => router.push(newAccountHref)}
          />
        </Card>
      ) : (
        <Card className="gap-lg">
          <MonthFigures summary={summary} />
        </Card>
      )}
    </View>
  );
}
