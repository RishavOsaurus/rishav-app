import type { AppStateStatus } from 'react-native';

import { waitWhileLocked } from '../locked-store';
import { createChunkedStorage, type SecureStoreLike } from '../secure-storage';

jest.mock('expo-secure-store', () => ({}));

// Pressing Done on an alarm can start the app while the phone is still locked.
// The saved sign-in can't be read then, and the app used to stay blank.
const KEY = 'sb-auth';

function phone() {
  const data = new Map<string, string>();
  const state = { locked: false, app: 'active' as AppStateStatus, tries: 0 };
  const guard = () => {
    state.tries += 1;
    if (state.locked) throw new Error('User interaction is not allowed.');
  };
  const store: SecureStoreLike = {
    getItemAsync: async (k) => {
      guard();
      return data.get(k) ?? null;
    },
    setItemAsync: async (k, v) => {
      guard();
      data.set(k, v);
    },
    deleteItemAsync: async (k) => {
      guard();
      data.delete(k);
    },
  };
  return { state, storage: createChunkedStorage(waitWhileLocked(store, () => state.app)) };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const session = JSON.stringify({
  access_token: 'header.payload.signature',
  refresh_token: 'refresh',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4_102_444_800,
  user: { id: 'owner' },
});

it('tells the app who is signed in once the phone is unlocked', async () => {
  const { state, storage } = phone();
  await storage.setItem(KEY, session);
  state.locked = true;

  const { createClient } =
    jest.requireActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
  const client = createClient('http://localhost:9', 'sb_publishable_test', {
    auth: { storage, storageKey: KEY, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const seen: (string | undefined)[] = [];
  client.auth.onAuthStateChange((_event, s) => {
    seen.push(s?.user.id);
  });

  await jest.advanceTimersByTimeAsync(5_000);
  expect(seen).toEqual([]); // still waiting, not signed out
  state.locked = false;
  await jest.advanceTimersByTimeAsync(1_000);
  expect(seen).toContain('owner');
  expect(seen).not.toContain(undefined);
});

it('waits as long as it takes while the app is behind the lock screen', async () => {
  const { state, storage } = phone();
  await storage.setItem(KEY, session);
  state.locked = true;
  state.app = 'background';
  const read = storage.getItem(KEY);
  await jest.advanceTimersByTimeAsync(10 * 60_000);
  state.locked = false;
  await jest.advanceTimersByTimeAsync(1_000);
  expect(await read).toBe(session);
});

it('keeps a renewed sign-in that arrives while the phone is locked', async () => {
  const { state, storage } = phone();
  state.locked = true;
  const saved = storage.setItem(KEY, session);
  await jest.advanceTimersByTimeAsync(2_000);
  state.locked = false;
  await jest.advanceTimersByTimeAsync(1_000);
  await saved;
  expect(await storage.getItem(KEY)).toBe(session);
});

it('gives up after a while in an open app, so sign-in shows instead of a blank screen', async () => {
  const { state, storage } = phone();
  state.locked = true;
  const read = storage.getItem(KEY);
  const write = storage.setItem(KEY, session).catch((e: Error) => e.message);
  await jest.advanceTimersByTimeAsync(5 * 60_000);
  expect(await read).toBeNull();
  expect(await write).toBe('User interaction is not allowed.');
  const { tries } = state;
  await jest.advanceTimersByTimeAsync(60_000);
  expect(state.tries).toBe(tries);
});
