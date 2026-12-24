import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

const DOTS = [
  ['bg-warm', 'To do'],
  ['bg-ink-faint', 'Done'],
  ['bg-accent', 'Birthday or date'],
] as const;

/** What the dots and red numbers mean. VoiceOver already says it on every day. */
export function CalendarKey({ note }: { note: string | null }) {
  return (
    <View className="gap-xs pt-md">
      <View
        className="flex-row flex-wrap justify-center gap-x-md gap-y-xs"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {DOTS.map(([color, label]) => (
          <View key={label} className="flex-row items-center gap-xs">
            <View className={`h-[6px] w-[6px] rounded-full ${color}`} />
            <ThemedText variant="caption" tone="muted">
              {label}
            </ThemedText>
          </View>
        ))}
        <ThemedText variant="caption" tone="danger">
          Holiday
        </ThemedText>
      </View>
      {note ? (
        <ThemedText variant="caption" tone="muted" className="text-center">
          {note}
        </ThemedText>
      ) : null}
    </View>
  );
}
