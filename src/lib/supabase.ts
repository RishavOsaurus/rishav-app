import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';

import { readEnv } from './env';
import { waitWhileLocked } from './locked-store';
import { createChunkedStorage } from './secure-storage';

let client: SupabaseClient | null = null;

/**
 * The app's one Supabase client, created on first use so a settings problem
 * surfaces as a readable error screen (via the root ErrorBoundary), not a
 * crash at import time. Only the publishable key is ever used here.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const env = readEnv();

  client = createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: {
      // The session lives in the Keychain / Keystore, unreadable while the phone is locked.
      storage: createChunkedStorage(waitWhileLocked(SecureStore, () => AppState.currentState)),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // no URLs to read a session from on a phone
    },
  });

  // Refresh the session only while the app is in the foreground (Supabase's
  // guidance for React Native): no background network work, no stale tokens.
  const supabase = client;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });

  return client;
}
