import type { SecureStoreLike } from './secure-storage';

const RETRY_MS = 250;
/** Tries while the app is open on screen (30 seconds) before giving up. */
const MAX_OPEN_TRIES = 120;

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, RETRY_MS));

/**
 * The iPhone's secure store can't be used while the phone is locked, yet an
 * alarm's "Done" can start the app right then. Supabase reads the session only
 * once at start, so a failed read left the app on its blank loading screen.
 * This keeps trying until the phone is unlocked. If the store still fails with
 * the app open, a read counts as "nothing saved" (the sign-in screen shows,
 * and what's stored stays), and a write reports its error.
 */
export function waitWhileLocked(
  store: SecureStoreLike,
  appState: () => string | null | undefined,
): SecureStoreLike {
  async function untilUnlocked<T>(action: () => Promise<T>): Promise<T> {
    let openTries = 0;
    for (;;) {
      try {
        return await action();
      } catch (error) {
        if (appState() === 'active') openTries += 1;
        if (openTries >= MAX_OPEN_TRIES) throw error;
        await pause();
      }
    }
  }

  return {
    getItemAsync: (key) => untilUnlocked(() => store.getItemAsync(key)).catch(() => null),
    setItemAsync: (key, value) => untilUnlocked(() => store.setItemAsync(key, value)),
    deleteItemAsync: (key) => untilUnlocked(() => store.deleteItemAsync(key)),
  };
}
