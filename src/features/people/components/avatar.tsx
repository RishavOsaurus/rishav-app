import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import { avatarTone, initials } from '../domain/avatar';

// Literal class names, so NativeWind can see every one of them.
const TONES = [
  'bg-avatar-1',
  'bg-avatar-2',
  'bg-avatar-3',
  'bg-avatar-4',
  'bg-avatar-5',
  'bg-avatar-6',
] as const;

const SIZES = { md: 'h-[44px] w-[44px]', lg: 'h-[72px] w-[72px]' } as const;

/** A person's initials in a soft circle whose colour is always the same for them. Decorative. */
export function Avatar({
  id,
  name,
  size = 'md',
}: {
  id: string;
  name: string;
  size?: 'md' | 'lg';
}) {
  return (
    <View
      className={`items-center justify-center rounded-full ${SIZES[size]} ${TONES[avatarTone(id) - 1]}`}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <ThemedText
        variant={size === 'lg' ? 'title' : 'subhead'}
        weight="semibold"
        maxFontSizeMultiplier={1.3}
      >
        {initials(name)}
      </ThemedText>
    </View>
  );
}
