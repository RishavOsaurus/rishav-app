import * as SecureStore from 'expo-secure-store';

/**
 * Key-value storage in the phone's secure store (iOS Keychain / Android
 * Keystore), for the sign-in session. Values over ~2 KB are unreliable in
 * SecureStore, so each value is split into chunks:
 *   `<key>.count` = number of chunks, `<key>.0`, `<key>.1`, ... = the pieces.
 * A value with a missing piece reads as null (signed out), never as garbage.
 */

/** The three SecureStore calls used, so tests can pass an in-memory fake. */
export type SecureStoreLike = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

export type ChunkedStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** Characters per chunk: safely under the ~2048-byte limit even for multi-byte text. */
export const CHUNK_SIZE = 1800;

const countKey = (key: string) => `${key}.count`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

export function createChunkedStorage(
  store: SecureStoreLike = SecureStore,
  chunkSize = CHUNK_SIZE,
): ChunkedStorage {
  async function readCount(key: string): Promise<number> {
    const raw = await store.getItemAsync(countKey(key));
    const count = raw === null ? 0 : Number(raw);
    return Number.isInteger(count) && count > 0 ? count : 0;
  }

  async function deleteChunks(key: string, from: number, to: number) {
    for (let i = from; i < to; i++) await store.deleteItemAsync(chunkKey(key, i));
  }

  return {
    async getItem(key) {
      const count = await readCount(key);
      if (count === 0) return null;
      const pieces: string[] = [];
      for (let i = 0; i < count; i++) {
        const piece = await store.getItemAsync(chunkKey(key, i));
        if (piece === null) return null;
        pieces.push(piece);
      }
      return pieces.join('');
    },

    async setItem(key, value) {
      const previous = await readCount(key);
      const pieces: string[] = [];
      for (let i = 0; i < value.length; i += chunkSize) pieces.push(value.slice(i, i + chunkSize));
      if (pieces.length === 0) pieces.push('');

      for (let i = 0; i < pieces.length; i++) await store.setItemAsync(chunkKey(key, i), pieces[i]);
      // The count goes last, so a value is only readable once all its pieces exist.
      await store.setItemAsync(countKey(key), String(pieces.length));
      await deleteChunks(key, pieces.length, previous);
    },

    async removeItem(key) {
      const count = await readCount(key);
      await store.deleteItemAsync(countKey(key));
      await deleteChunks(key, 0, count);
    },
  };
}
