import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { use } from 'react';
import { Pressable } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { spacing, shadows, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

type FabProps = { icon?: IconName; label: string; onPress: () => void };

/** Height a page leaves free at its end so the floating button never covers the last item. */
export const FAB_CLEARANCE = 60 + spacing.md;

/** The floating round action button, sitting just above the tab bar. */
export function Fab({ icon = 'add', label, onPress }: FabProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const tabBarHeight = use(BottomTabBarHeightContext) ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="absolute right-lg"
      style={{ bottom: tabBarHeight + spacing.md }}
    >
      {({ pressed }) => (
        <Animated.View
          className="h-[60px] w-[60px] items-center justify-center rounded-full bg-bar"
          style={{
            boxShadow: shadows.floating,
            transform: [{ scale: pressed && !reduceMotion ? 0.95 : 1 }],
            transitionProperty: 'transform',
            transitionDuration: 120,
            transitionTimingFunction: EASE_OUT,
          }}
        >
          <Icon name={icon} size={26} color={colors['on-bar']} />
        </Animated.View>
      )}
    </Pressable>
  );
}
