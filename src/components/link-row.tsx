import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { ThemedText, type TextTone } from './themed-text';

type LinkRowProps = {
  title: string;
  detail?: string | null;
  /** On the right: an amount or a short status. */
  value?: string;
  valueTone?: TextTone;
  icon?: IconName;
  onPress: () => void;
  /** Something under the text, such as a progress bar. */
  children?: ReactNode;
};

/** A row in a card that opens a page. Screen readers hear it as one button. */
export function LinkRow({
  title,
  detail,
  value,
  valueTone = 'default',
  icon,
  onPress,
  children,
}: LinkRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, detail, value].filter(Boolean).join(', ')}
      className="min-h-[60px] justify-center gap-sm rounded-lg px-md py-sm active:bg-sunken"
    >
      <View className="flex-row items-center gap-md">
        {icon ? <Icon name={icon} color={colors['ink-muted']} size={20} /> : null}
        <View className="flex-1 gap-xs">
          <ThemedText weight="semibold">{title}</ThemedText>
          {detail ? (
            <ThemedText variant="footnote" tone="muted">
              {detail}
            </ThemedText>
          ) : null}
        </View>
        {value ? (
          <ThemedText weight="semibold" tone={valueTone} className="shrink text-right">
            {value}
          </ThemedText>
        ) : null}
        <Icon name="chevronRight" color={colors['ink-faint']} size={16} />
      </View>
      {children}
    </Pressable>
  );
}
