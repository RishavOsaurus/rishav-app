import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

import {
  ensureNotificationPermission,
  notificationAccess,
  type NotificationAccess,
} from '@/lib/notifications/permission';

/**
 * Whether reminders can show, and a way to ask the first time one is added.
 * If they can't, explains it plainly and offers Settings.
 */
export function useNotificationAccess() {
  const [access, setAccess] = useState<NotificationAccess | null>(null);

  useEffect(() => {
    notificationAccess().then(setAccess, () => setAccess(null));
  }, []);

  const requestIfNeeded = async (): Promise<boolean> => {
    let allowed = false;
    try {
      allowed = await ensureNotificationPermission();
      setAccess(allowed ? 'granted' : await notificationAccess());
    } catch (error) {
      if (__DEV__) console.warn('[reminders] permission request failed', error);
    }
    if (!allowed) {
      Alert.alert(
        'Notifications are off',
        'Your reminders are kept, but your phone won’t show them until you allow notifications for this app in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
    }
    return allowed;
  };

  return { access, requestIfNeeded };
}
