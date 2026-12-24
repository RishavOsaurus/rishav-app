import { Alert } from 'react-native';

/** Asks before something that can't be undone, and says so if it then fails. */
export function confirmDelete(
  title: string,
  message: string,
  run: () => Promise<unknown>,
  action = 'Delete',
): void {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: () => tryOrTell(run) },
  ]);
}

/** Runs something and tells the owner if it fails, instead of failing silently. */
export async function tryOrTell(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    Alert.alert('That didn’t work', error instanceof OwnerError ? error.message : 'Try again.');
  }
}

/** An error whose message is written for the owner. */
export class OwnerError extends Error {}
