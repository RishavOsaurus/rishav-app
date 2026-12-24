import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import type { TransactionItem } from '../data/transactions-repo';
import { describe } from '../domain/describe';
import { useOwnCategories } from '../hooks/use-money';
import { transactionHref } from '../routes';

type TransactionListProps = {
  items: readonly TransactionItem[];
  /** On an account's page: show what each one did to that account. */
  accountId?: string;
};

/** Transactions under the day they happened, newest first. Tap one to change it. */
export function TransactionList({ items, accountId }: TransactionListProps) {
  const cal = useCalendar();
  const today = useToday();
  const own = useOwnCategories();
  const days = new Map<string, TransactionItem[]>();
  for (const tx of items) days.set(tx.day, [...(days.get(tx.day) ?? []), tx]);

  return (
    <View className="gap-lg">
      {[...days].map(([day, list]) => (
        <View key={day} className="gap-sm">
          <ThemedText variant="footnote" weight="semibold" tone="muted" accessibilityRole="header">
            {relativeDayLabel(day, today, cal)}
          </ThemedText>
          <Card padded={false} className="p-xs">
            {list.map((tx) => {
              const d = describe(tx, own.byId, accountId);
              return (
                <Pressable
                  key={tx.id}
                  onPress={() => router.push(transactionHref(tx.id))}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.title}, ${d.detail}, ${d.amount}`}
                  className="min-h-[60px] flex-row items-center gap-md rounded-lg px-md py-sm active:bg-sunken"
                >
                  <View className="flex-1 gap-xs">
                    <ThemedText weight="semibold">{d.title}</ThemedText>
                    <ThemedText variant="footnote" tone="muted">
                      {d.detail}
                    </ThemedText>
                  </View>
                  <ThemedText
                    weight="semibold"
                    tone={d.incoming ? 'accent' : 'default'}
                    className="shrink text-right"
                  >
                    {d.amount}
                  </ThemedText>
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
    </View>
  );
}
