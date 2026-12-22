import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { use, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  /** Scrolls by default. Turn off for screens that center a single block. */
  scroll?: boolean;
  /**
   * Safe-area edges to pad. Tab screens have no header, so they pass ['top'];
   * screens under a native header get their top inset from the navigator.
   */
  edges?: Edge[];
  /** Extra classes for the content container (layout only, not colors). */
  contentClassName?: string;
};

/**
 * The standard page: solid sage canvas, screen-edge padding and vertical rhythm.
 * (A background gradient was tried and removed: between such close shades the
 * phone draws visible stripes, which looked like scratches on device.) Inside the tabs it also leaves
 * room for the floating tab bar, so it never covers the last item.
 */
export function Screen({ children, scroll = true, edges = [], contentClassName }: ScreenProps) {
  // Undefined outside the tab navigator (sign-in, Profile), where there is no bar.
  const tabBarHeight = use(BottomTabBarHeightContext) ?? 0;
  const content = `px-lg gap-2xl ${contentClassName ?? ''}`;
  const bottomSpace = { paddingBottom: tabBarHeight + spacing['3xl'] };

  return (
    <SafeAreaView edges={edges} className="flex-1 bg-canvas">
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerClassName={`grow pt-lg ${content}`}
          contentContainerStyle={bottomSpace}
        >
          {children}
        </ScrollView>
      ) : (
        <View className={`flex-1 pt-lg ${content}`} style={bottomSpace}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}
