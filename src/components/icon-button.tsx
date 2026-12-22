import { Pressable, type PressableProps } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './icon';

type IconButtonProps = Omit<PressableProps, 'children'> & {
  icon: IconName;
  /** Read by screen readers; icon-only buttons have no visible text. */
  label: string;
  className?: string;
};

/** The outlined circular button from the design reference (44pt touch target). */
export function IconButton({ icon, label, className, disabled, ...props }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      className={`h-[48px] w-[48px] items-center justify-center rounded-full border border-rim bg-surface active:bg-sunken ${disabled ? 'opacity-45' : ''} ${className ?? ''}`}
      {...props}
    >
      <Icon name={icon} color={colors.ink} />
    </Pressable>
  );
}
