import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

type CardProps = ViewProps & {
  children: ReactNode;
  /** `frosted` sits on the background; `raised` is the bright version for emphasis. */
  tone?: 'frosted' | 'raised';
  /** Inner padding. Turn off when the content brings its own (e.g. EmptyState). */
  padded?: boolean;
  /** Layout classes only (padding, gap, flex). Colors come from `tone`. */
  className?: string;
};

const toneClass = {
  frosted: 'bg-surface border-rim',
  raised: 'bg-raised border-rim',
} as const;

/** The soft, rounded panel from the design reference: no shadow, a light edge. */
export function Card({
  children,
  tone = 'frosted',
  padded = true,
  className,
  style,
  ...props
}: CardProps) {
  return (
    <View
      className={`rounded-xl border ${padded ? 'p-xl' : ''} ${toneClass[tone]} ${className ?? ''}`}
      style={[{ borderCurve: 'continuous' }, style]}
      {...props}
    >
      {children}
    </View>
  );
}
