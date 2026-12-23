import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

export type AlarmModule = (typeof import('react-native-alarm-scheduler'))['default'];

/**
 * The phone's alarm system, or null where it can't ring: Expo Go (which lacks
 * the native code) and anything but an iPhone. Loaded on first use only,
 * because just importing the package fails in Expo Go.
 */
export function alarmModule(): AlarmModule | null {
  if (Platform.OS !== 'ios' || isRunningInExpoGo()) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('react-native-alarm-scheduler') as { default: AlarmModule }).default;
}
