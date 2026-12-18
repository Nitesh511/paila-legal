/**
 * Storage for the Supabase session in the phone's keychain / keystore (PDF 4: "the session is kept
 * in secure storage"). expo-secure-store values should stay under 2048 bytes and a session is
 * bigger, so a value is split into chunks: `<key>.n` holds the count, `<key>.0`… the parts.
 * Pure (the store is passed in), so it can be tested without a phone.
 */

export type SecureStoreLike = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

/** Session JSON is ASCII, so characters = bytes; well under the 2048-byte limit. */
const CHUNK = 1800;

async function countOf(store: SecureStoreLike, key: string) {
  const n = Number(await store.getItemAsync(`${key}.n`));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export function chunkedSecureStorage(store: SecureStoreLike) {
  return {
    async getItem(key: string): Promise<string | null> {
      const n = await countOf(store, key);
      if (!n) return null;
      const parts = await Promise.all(Array.from({ length: n }, (_, i) => store.getItemAsync(`${key}.${i}`)));
      return parts.some((p) => p == null) ? null : parts.join('');
    },

    async setItem(key: string, value: string): Promise<void> {
      const old = await countOf(store, key);
      const n = Math.max(1, Math.ceil(value.length / CHUNK));
      for (let i = 0; i < n; i++) await store.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
      await store.setItemAsync(`${key}.n`, String(n));
      for (let i = n; i < old; i++) await store.deleteItemAsync(`${key}.${i}`);
    },

    async removeItem(key: string): Promise<void> {
      const n = await countOf(store, key);
      await store.deleteItemAsync(`${key}.n`);
      for (let i = 0; i < n; i++) await store.deleteItemAsync(`${key}.${i}`);
    },
  };
}
