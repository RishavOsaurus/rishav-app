import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { ThemedText, type TextTone } from './themed-text';

const variants = {
  /** Deep teal pill: the one main action on a screen. */
  primary: {
    container: 'bg-accent active:opacity-85',
    tone: 'on-accent',
    spinner: 'on-accent',
  },
  /** Bright pill, like a selected chip. */
  secondary: {
    container: 'bg-raised active:bg-surface',
    tone: 'default',
    spinner: 'ink',
  },
  /** Thin light edge, transparent inside: unselected chips, quiet options. */
  outline: {
    container: 'border border-rim active:bg-surface',
    tone: 'default',
    spinner: 'ink',
  },
  /** Text only, for low-emphasis actions. */
  ghost: {
    container: 'active:bg-surface',
    tone: 'accent',
    spinner: 'accent',
  },
  /** Text only, in the danger colour: delete and other actions that lose data. */
  destructive: {
    container: 'active:bg-surface',
    tone: 'danger',
    spinner: 'danger',
  },
} as const satisfies Record<string, { container: string; tone: TextTone; spinner: ColorToken }>;

const sizes = {
  /** Same height, narrow side padding: for equal-width options in a row. */
  compact: 'min-h-[48px] px-sm py-sm',
  md: 'min-h-[48px] px-xl py-sm',
  lg: 'min-h-[56px] px-2xl py-md',
} as const;

export type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
  className?: string;
};

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const v = variants[variant];
  const isDisabled = !!disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={`flex-row items-center justify-center rounded-full ${v.container} ${sizes[size]} ${
        isDisabled ? 'opacity-45' : ''
      } ${className ?? ''}`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={colors[v.spinner]} />
      ) : (
        <ThemedText variant="headline" tone={v.tone}>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}
