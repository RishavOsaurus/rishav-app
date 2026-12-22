import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/** Android groups notifications into channels; reminders get their own. */
export const REMINDER_CHANNEL = 'reminders';

export type NotificationAccess = 'granted' | 'denied' | 'undetermined';

export async function notificationAccess(): Promise<NotificationAccess> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Asks for permission the first time it's needed (when a reminder is added),
 * never on launch. Returns whether reminders can be shown.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Reminders',
      importance: AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (__DEV__)
    console.log(`[reminders] permission is ${current.status} (can ask: ${current.canAskAgain})`);
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  if (__DEV__) console.log(`[reminders] asked for permission: ${asked.status}`);
  return asked.granted;
}
