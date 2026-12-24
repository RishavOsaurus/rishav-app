import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/**
 * The app's icon set: outline SF Symbols on iOS, Material Symbols on Android.
 * Add names here rather than using SymbolView directly, so icons stay consistent.
 */
const icons = {
  home: { ios: 'house', android: 'home' },
  plan: { ios: 'list.bullet.clipboard', android: 'assignment' },
  money: { ios: 'wallet.bifold', android: 'account_balance_wallet' },
  documents: { ios: 'doc.text', android: 'description' },
  vault: { ios: 'lock', android: 'lock' },
  person: { ios: 'person', android: 'person' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronUp: { ios: 'chevron.up', android: 'keyboard_arrow_up' },
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down' },
  add: { ios: 'plus', android: 'add' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
  calendar: { ios: 'calendar', android: 'calendar_today' },
  search: { ios: 'magnifyingglass', android: 'search' },
  repeat: { ios: 'repeat', android: 'repeat' },
  bell: { ios: 'bell', android: 'notifications' },
  alarm: { ios: 'alarm', android: 'alarm' },
  folder: { ios: 'folder', android: 'folder' },
  trash: { ios: 'trash', android: 'delete' },
  clock: { ios: 'clock', android: 'schedule' },
  checklist: { ios: 'checklist', android: 'checklist' },
  pencil: { ios: 'pencil', android: 'edit' },
  flag: { ios: 'flag', android: 'flag' },
  habit: { ios: 'leaf', android: 'eco' },
  goal: { ios: 'target', android: 'track_changes' },
  pause: { ios: 'pause', android: 'pause' },
  play: { ios: 'play', android: 'play_arrow' },
  archive: { ios: 'archivebox', android: 'archive' },
  holiday: { ios: 'sun.max', android: 'sunny' },
  pin: { ios: 'pin', android: 'push_pin' },
  pinFilled: { ios: 'pin.fill', android: 'keep' },
  note: { ios: 'note.text', android: 'notes' },
  journal: { ios: 'book.closed', android: 'book' },
  memory: { ios: 'sparkles', android: 'auto_awesome' },
  bookmark: { ios: 'bookmark', android: 'bookmark' },
  photo: { ios: 'photo', android: 'image' },
  star: { ios: 'star', android: 'star' },
  starFilled: { ios: 'star.fill', android: 'star_rate' },
  minus: { ios: 'minus', android: 'remove' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof icons;

type IconProps = {
  name: IconName;
  /** Usually a value from `useTheme().colors`. */
  color: ColorValue;
  size?: number;
};

export function Icon({ name, color, size = 22 }: IconProps) {
  return (
    <SymbolView
      name={icons[name]}
      tintColor={color}
      size={size}
      weight="regular"
      importantForAccessibility="no"
      accessibilityElementsHidden
    />
  );
}
