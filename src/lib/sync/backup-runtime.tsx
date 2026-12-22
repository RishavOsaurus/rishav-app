import { addNetworkStateListener } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onLocalChange } from '@/lib/local-changes';

import { backUp, refreshPending, stopBackups } from './backup-engine';
import { setBackupStatus } from './backup-status';

const DEBOUNCE_MS = 1500;

/**
 * Runs backups in the background while signed in: at start, shortly after
 * every change, when the app comes back to the front, and as soon as the
 * connection returns. Renders nothing.
 */
export function BackupRuntime() {
  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const run = (force = false) =>
      backUp({ force }).catch((error) => {
        if (__DEV__) console.warn('[backup]', error);
      });

    run();
    const changes = onLocalChange(() => {
      void refreshPending().catch(() => {});
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => run(), DEBOUNCE_MS);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    const network = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
      const online = Boolean(isConnected) && isInternetReachable !== false;
      setBackupStatus({ online });
      if (online) run(true);
    });

    return () => {
      if (debounce) clearTimeout(debounce);
      changes();
      appState.remove();
      network.remove();
      stopBackups();
    };
  }, []);

  return null;
}
