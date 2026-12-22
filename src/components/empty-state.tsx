import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ThemedText } from './themed-text';

type EmptyStateProps = {
  title: string;
  description: string;
  /** An outline icon, drawn inside a bright circle with a light edge. */
  icon?: ReactNode;
  /** Optional actions, e.g. a Button. */
  children?: ReactNode;
};

/** An honest "nothing here yet" block: says what the section will hold. */
export function EmptyState({ title, description, icon, children }: EmptyStateProps) {
  return (
    // Sizes to its content. (It used to fill the parent, which collapsed it to
    // zero height inside a card on device.)
    <View className="items-center justify-center gap-lg px-2xl py-4xl">
      {icon ? (
        <View
          className="h-[64px] w-[64px] items-center justify-center rounded-full border border-rim bg-raised"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {icon}
        </View>
      ) : null}
      <View className="max-w-[320px] items-center gap-sm">
        <ThemedText variant="title-2" className="text-center">
          {title}
        </ThemedText>
        <ThemedText variant="callout" tone="muted" className="text-center">
          {description}
        </ThemedText>
      </View>
      {children ? <View className="mt-sm items-center gap-sm">{children}</View> : null}
    </View>
  );
}
