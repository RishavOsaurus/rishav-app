import { View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';

import { formatMoney } from '../domain/amount';
import type { CategoryTotal } from '../domain/totals';

/** Where the money went, largest first; each bar is measured against the largest. */
export function SpendingList({ items }: { items: readonly CategoryTotal[] }) {
  const largest = Math.max(1, ...items.map((c) => c.amount));
  return (
    <View className="gap-lg">
      {items.map((c) => (
        <View
          key={c.root}
          accessible
          accessibilityLabel={`${c.name} ${formatMoney(c.amount)}`}
          className="gap-xs"
        >
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-md">
            <ThemedText variant="subhead">{c.name}</ThemedText>
            <ThemedText variant="subhead" weight="semibold">
              {formatMoney(c.amount)}
            </ThemedText>
          </View>
          <ProgressBar value={c.amount / largest} label={c.name} />
        </View>
      ))}
    </View>
  );
}
