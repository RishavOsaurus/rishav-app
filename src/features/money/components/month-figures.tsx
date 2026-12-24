import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import { formatMoney } from '../domain/amount';
import type { Summary } from '../domain/totals';

/** Income, spending and what's left. One line each, so long amounts never squeeze. */
export function MonthFigures({ summary }: { summary: Summary }) {
  const rows = [
    ['Income', summary.income],
    ['Spending', summary.spending],
    [summary.left < 0 ? 'Overspent' : 'Left', Math.abs(summary.left)],
  ] as const;
  return (
    <View className="gap-sm">
      {rows.map(([label, amount], i) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label} ${formatMoney(amount)}`}
          className={`flex-row flex-wrap items-baseline justify-between gap-x-md ${
            i === 2 ? 'border-t border-border pt-sm' : ''
          }`}
        >
          <ThemedText tone="muted">{label}</ThemedText>
          <ThemedText
            variant={i === 2 ? 'title-2' : 'headline'}
            tone={i === 2 && summary.left < 0 ? 'danger' : 'default'}
          >
            {formatMoney(amount)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}
