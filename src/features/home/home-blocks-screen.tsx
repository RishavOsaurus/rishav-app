import { Switch, View } from 'react-native';

import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import { BLOCKS, changeLayout, moveBlock, showBlock, useHomeLayout } from './blocks';

/** Choose which blocks Home shows, and in what order. */
export function HomeBlocksScreen() {
  const { colors } = useTheme();
  const layout = useHomeLayout();
  return (
    <Screen>
      <ThemedText tone="muted">
        Turn blocks off to hide them. A block with nothing in it may stay out of the way by itself.
      </ThemedText>
      <Card padded={false} className="p-xs">
        {layout.order.map((id, i) => {
          const label = BLOCKS.find((b) => b.id === id)?.label ?? id;
          return (
            <View key={id} className="min-h-[60px] flex-row items-center gap-sm px-md py-xs">
              <ThemedText className="flex-1">{label}</ThemedText>
              <IconButton
                icon="chevronUp"
                label={`Move ${label} up`}
                disabled={i === 0}
                onPress={() => changeLayout((l) => moveBlock(l, id, -1))}
              />
              <IconButton
                icon="chevronDown"
                label={`Move ${label} down`}
                disabled={i === layout.order.length - 1}
                onPress={() => changeLayout((l) => moveBlock(l, id, 1))}
              />
              <Switch
                value={!layout.hidden.includes(id)}
                onValueChange={(on) => changeLayout((l) => showBlock(l, id, on))}
                accessibilityLabel={`Show ${label}`}
                trackColor={{ true: colors.accent }}
              />
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
