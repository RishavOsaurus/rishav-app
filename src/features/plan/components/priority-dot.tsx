import { View } from 'react-native';

import type { Priority } from '../domain/types';

const dot: Record<Exclude<Priority, 0>, string> = { 1: 'bg-accent', 2: 'bg-warm', 3: 'bg-danger' };

/** A small coloured dot for low/medium/high. Decorative: the row's label says the priority. */
export function PriorityDot({ priority }: { priority: Priority }) {
  if (priority === 0) return null;
  return (
    <View
      className={`h-[10px] w-[10px] rounded-full ${dot[priority]}`}
      importantForAccessibility="no"
      accessibilityElementsHidden
    />
  );
}
