import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { use } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { shadows, spacing, useTheme } from '@/theme';

import { ThemedText } from './themed-text';

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

/** Space between the bar and the bottom safe-area edge. */
const BOTTOM_GAP = spacing.sm;

/**
 * The floating pill tab bar from docs/design inspo.png: a deep teal capsule
 * with round tab buttons; the current tab widens to show its name.
 *
 * Tab switches are instant (they happen 100+ times a day); the only motion is
 * a short press-shrink for feedback, dropped when Reduce Motion is on.
 */
export function PillTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const reportHeight = use(BottomTabBarHeightCallbackContext);

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center px-md"
      style={{ paddingBottom: insets.bottom + BOTTOM_GAP }}
      // Screens pad their content by this much so the bar never hides the last item.
      onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}
    >
      <View
        role="tablist"
        // Full width (capped on big screens) so the bar never changes size between tabs:
        // the selected pill takes the spare room, the others stay 44pt circles.
        className="w-full max-w-[440px] flex-row items-center gap-xs rounded-full bg-bar p-xs"
        style={{ boxShadow: shadows.floating }}
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const title = options.title ?? route.name;
          const iconColor = focused ? colors['on-bar-active'] : colors['on-bar'];

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityRole="tab"
              accessibilityLabel={`${title}, tab, ${index + 1} of ${state.routes.length}`}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              testID={`tab-${route.name}`}
              className={focused ? 'flex-1' : undefined}
            >
              {({ pressed }) => (
                <Animated.View
                  style={{
                    transform: [{ scale: pressed && !reduceMotion ? 0.95 : 1 }],
                    transitionProperty: 'transform',
                    transitionDuration: 120,
                    transitionTimingFunction: EASE_OUT,
                  }}
                >
                  <View
                    className={`h-[44px] min-w-[44px] flex-row items-center justify-center gap-sm rounded-full ${
                      focused ? 'bg-bar-active px-md' : 'border border-on-bar/25'
                    }`}
                  >
                    {options.tabBarIcon?.({ focused, color: iconColor, size: 22 })}
                    {focused ? (
                      <ThemedText
                        variant="subhead"
                        weight="semibold"
                        tone="on-bar-active"
                        maxFontSizeMultiplier={1.3}
                        numberOfLines={1}
                      >
                        {title}
                      </ThemedText>
                    ) : null}
                  </View>
                </Animated.View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
