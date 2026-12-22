import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { offerRestoreIfEmpty } from './restore-flow';

/** Checks once after sign-in whether to offer a restore. Renders nothing. */
export function RestoreOffer() {
  const queryClient = useQueryClient();
  useEffect(() => {
    offerRestoreIfEmpty(queryClient).catch((error) => {
      // Offline at launch: no offer this time; Profile has the button.
      if (__DEV__) console.warn('[restore]', error);
    });
  }, [queryClient]);
  return null;
}
