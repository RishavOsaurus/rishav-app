import { Pressable, ScrollView, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

export type Choice<T extends string | number> = { value: T; label: string; icon?: IconName };

type ChoicePillsProps<T extends string | number> = {
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What the group is, for screen readers ("View", "Priority"). */
  label: string;
  /** "tabs" switch views; "radio" picks a value in a form. */
  kind?: 'tabs' | 'radio';
  /** Scroll sideways when the pills don't fit (long lists, large text). */
  scroll?: boolean;
};

/**
 * A row of pill chips, like the design reference's "Steps / Regularity" row:
 * the selected one is a bright filled pill, the others have a thin light edge.
 */
export function ChoicePills<T extends string | number>({
  choices,
  value,
  onChange,
  label,
  kind = 'radio',
  scroll = false,
}: ChoicePillsProps<T>) {
  const { colors } = useTheme();
  const pills = choices.map((choice) => {
    const selected = choice.value === value;
    return (
      <Pressable
        key={String(choice.value)}
        onPress={() => onChange(choice.value)}
        accessibilityRole={kind === 'tabs' ? 'tab' : 'radio'}
        accessibilityLabel={choice.label}
        accessibilityState={kind === 'tabs' ? { selected } : { checked: selected }}
        hitSlop={4}
        className={`min-h-[44px] flex-row items-center gap-xs rounded-full px-lg ${
          selected ? 'bg-raised' : 'border border-rim active:bg-surface'
        }`}
      >
        {choice.icon ? (
          <Icon name={choice.icon} size={16} color={selected ? colors.ink : colors['ink-muted']} />
        ) : null}
        <ThemedText
          variant="subhead"
          weight={selected ? 'semibold' : 'medium'}
          tone={selected ? 'default' : 'muted'}
        >
          {choice.label}
        </ThemedText>
      </Pressable>
    );
  });

  const role = kind === 'tabs' ? 'tablist' : 'radiogroup';
  if (scroll) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole={role}
        accessibilityLabel={label}
        contentContainerClassName="items-center gap-sm"
        // Let the row run to the screen edges while lining up with the content.
        className="-mx-lg"
        // A ScrollView grows to fill spare height by default; in a short page
        // that stretched every pill to half the screen. Never let it grow.
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: spacing.lg }}
      >
        {pills}
      </ScrollView>
    );
  }
  return (
    <View accessibilityRole={role} accessibilityLabel={label} className="flex-row flex-wrap gap-sm">
      {pills}
    </View>
  );
}
