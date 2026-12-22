import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import { HEATMAP_ROWS, type CellState, type HeatCell } from '../domain/stats';

const CELL = 18;

/**
 * The last weeks as a grid: one column per week, Monday at the top. States
 * differ by shape as well as colour (filled, half-filled, outlined, a dot, a
 * dash), and each cell says its state in words to VoiceOver.
 */
export function Heatmap({ columns }: { columns: HeatCell[][] }) {
  return (
    <View className="gap-md">
      <View className="flex-row gap-[4px]">
        <View
          className="gap-[4px]"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {HEATMAP_ROWS.map((d, i) => (
            <View key={i} style={{ height: CELL }} className="justify-center pr-xs">
              {/* Row letters must line up with the fixed-size cells; they're hidden from VoiceOver. */}
              <ThemedText variant="caption" tone="faint" maxFontSizeMultiplier={1.2}>
                {d}
              </ThemedText>
            </View>
          ))}
        </View>
        {columns.map((column) => (
          <View key={column[0].day} className="gap-[4px]">
            {column.map((cell) => (
              <Cell key={cell.day} cell={cell} />
            ))}
          </View>
        ))}
      </View>
      <Legend />
    </View>
  );
}

function Cell({ cell }: { cell: HeatCell }) {
  return (
    <View
      accessible={cell.state !== 'future'}
      accessibilityLabel={cell.label}
      style={{ width: CELL, height: CELL }}
      className="items-center justify-center"
    >
      <Mark state={cell.state} />
    </View>
  );
}

function Mark({ state }: { state: CellState }) {
  switch (state) {
    case 'done':
      return <View className="h-full w-full rounded-[4px] bg-accent" />;
    case 'partial':
      return (
        <View className="h-full w-full items-center justify-center rounded-[4px] border border-accent">
          <View className="h-[8px] w-[8px] rounded-[2px] bg-accent" />
        </View>
      );
    case 'missed':
      return <View className="h-full w-full rounded-[4px] border border-border-strong" />;
    case 'open':
      return <View className="h-full w-full rounded-[4px] border border-border" />;
    case 'paused':
      return (
        <View className="h-full w-full items-center justify-center rounded-[4px] border border-border">
          <View className="h-[2px] w-[8px] bg-ink-faint" />
        </View>
      );
    case 'off':
      return <View className="h-[4px] w-[4px] rounded-full bg-border" />;
    case 'future':
      return null;
  }
}

function Legend() {
  const items: [CellState, string][] = [
    ['done', 'Done'],
    ['partial', 'Part'],
    ['missed', 'Missed'],
    ['paused', 'Paused'],
    ['off', 'Not due'],
  ];
  return (
    <View
      className="flex-row flex-wrap gap-md"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {items.map(([state, label]) => (
        <View key={state} className="flex-row items-center gap-xs">
          <View style={{ width: 12, height: 12 }} className="items-center justify-center">
            <Mark state={state} />
          </View>
          <ThemedText variant="caption" tone="muted">
            {label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}
