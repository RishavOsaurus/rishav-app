import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ThemedText } from './themed-text';

type TabHeaderProps = {
  title: string;
  /** A short line under the title. */
  subtitle?: string;
  /** Right-side actions, e.g. an IconButton. */
  actions?: ReactNode;
};

/** The top of a tab screen: a large title with optional actions, no native header. */
export function TabHeader({ title, subtitle, actions }: TabHeaderProps) {
  return (
    <View className="flex-row items-start justify-between gap-md">
      <View className="flex-1 gap-xs">
        <ThemedText variant="large-title">{title}</ThemedText>
        {subtitle ? (
          <ThemedText variant="subhead" tone="muted">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {actions}
    </View>
  );
}
