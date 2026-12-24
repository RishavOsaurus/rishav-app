import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { adMonthName, bsMonthName } from '@/lib/calendar/format';
import { monthTitle } from '@/lib/calendar/month';

import { formatMoney } from '../domain/amount';
import type { MonthReport } from '../domain/reports';

const HEIGHT = 132;

/**
 * Income beside spending for each month. Tap a month for its figures; screen
 * readers hear them on the month itself. The two are told apart by position
 * and by the key above, not only by colour.
 */
export function YearChart({
  months,
  selected,
  onSelect,
}: {
  months: readonly MonthReport[];
  selected: number;
  onSelect: (month: number) => void;
}) {
  const top = Math.max(1, ...months.flatMap((m) => [m.income, m.spending]));
  const bar = (amount: number) => Math.round((Math.max(0, amount) / top) * HEIGHT);
  return (
    <View className="gap-md">
      <View className="flex-row flex-wrap gap-lg" importantForAccessibility="no-hide-descendants">
        <Key className="bg-accent" label="Income (left)" />
        <Key className="bg-warm" label="Spending (right)" />
      </View>
      <View className="flex-row items-end">
        {Array.from({ length: 12 }, (_, i) => {
          const m = months.find((x) => x.month.month === i + 1);
          const cal = months[0]?.month.cal ?? 'ad';
          const name = cal === 'bs' ? bsMonthName(i + 1) : adMonthName(i + 1, true);
          const on = selected === i + 1;
          return (
            <Pressable
              key={i}
              disabled={!m}
              onPress={() => onSelect(i + 1)}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !m }}
              accessibilityLabel={
                m
                  ? `${monthTitle(m.month)}: income ${formatMoney(m.income)}, spending ${formatMoney(m.spending)}`
                  : `${name}: not yet`
              }
              className="flex-1 items-center gap-xs"
            >
              <View
                className={`w-full flex-row items-end justify-center rounded-sm pt-xs ${on ? 'bg-sunken' : ''}`}
                style={{ height: HEIGHT + 4, gap: 2 }}
              >
                <View className="w-[8px] bg-accent" style={bars(bar(m?.income ?? 0))} />
                <View className="w-[8px] bg-warm" style={bars(bar(m?.spending ?? 0))} />
              </View>
              <ThemedText
                variant="caption"
                tone={on ? 'default' : 'faint'}
                maxFontSizeMultiplier={1.3}
              >
                {name.charAt(0)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const bars = (height: number) => ({
  height,
  borderTopLeftRadius: 3,
  borderTopRightRadius: 3,
});

function Key({ className, label }: { className: string; label: string }) {
  return (
    <View className="flex-row items-center gap-xs">
      <View className={`h-[10px] w-[10px] rounded-full ${className}`} />
      <ThemedText variant="footnote" tone="muted">
        {label}
      </ThemedText>
    </View>
  );
}
