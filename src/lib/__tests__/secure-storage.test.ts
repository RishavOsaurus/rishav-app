import { createChunkedStorage, type SecureStoreLike } from '../secure-storage';

jest.mock('expo-secure-store', () => ({}));

function memoryStore() {
  const data = new Map<string, string>();
  const store: SecureStoreLike = {
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      data.set(k, v);
    },
    deleteItemAsync: async (k) => {
      data.delete(k);
    },
  };
  return { store, data };
}

describe('chunked secure storage', () => {
  it('round-trips a small value in one chunk', async () => {
    const { store, data } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    await storage.setItem('session', 'hello');
    expect(await storage.getItem('session')).toBe('hello');
    expect([...data.keys()].sort()).toEqual(['session.0', 'session.count']);
  });

  it('splits a large value and puts it back together exactly', async () => {
    const { store, data } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    const big = 'abcdefghij'.repeat(7) + 'xyz'; // 73 chars → 8 chunks
    await storage.setItem('session', big);
    expect(data.get('session.count')).toBe('8');
    expect(await storage.getItem('session')).toBe(big);
  });

  it('handles a realistic session size with the real chunk size', async () => {
    const { store } = memoryStore();
    const storage = createChunkedStorage(store);
    const session = JSON.stringify({
      access_token: 'x'.repeat(3000),
      refresh_token: 'y'.repeat(40),
      user: { email: 'é@ü.np' },
    });
    await storage.setItem('sb-auth', session);
    expect(await storage.getItem('sb-auth')).toBe(session);
  });

  it('returns null for something never saved', async () => {
    const storage = createChunkedStorage(memoryStore().store, 10);
    expect(await storage.getItem('missing')).toBeNull();
  });

  it('cleans up leftover chunks when a value shrinks', async () => {
    const { store, data } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    await storage.setItem('session', 'x'.repeat(35)); // 4 chunks
    await storage.setItem('session', 'short'); // 1 chunk
    expect(await storage.getItem('session')).toBe('short');
    expect([...data.keys()].sort()).toEqual(['session.0', 'session.count']);
  });

  it('removes every piece on sign-out', async () => {
    const { store, data } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    await storage.setItem('session', 'x'.repeat(25));
    await storage.removeItem('session');
    expect(data.size).toBe(0);
    expect(await storage.getItem('session')).toBeNull();
  });

  it('treats a value with a missing piece as signed out, not as garbage', async () => {
    const { store, data } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    await storage.setItem('session', 'x'.repeat(25));
    data.delete('session.1');
    expect(await storage.getItem('session')).toBeNull();
  });

  it('ignores a corrupted count', async () => {
    const { store, data } = memoryStore();
    data.set('session.count', 'banana');
    expect(await createChunkedStorage(store, 10).getItem('session')).toBeNull();
  });

  it('keeps separate keys apart', async () => {
    const { store } = memoryStore();
    const storage = createChunkedStorage(store, 10);
    await storage.setItem('a', 'first value here');
    await storage.setItem('b', 'second');
    expect(await storage.getItem('a')).toBe('first value here');
    expect(await storage.getItem('b')).toBe('second');
  });
});
