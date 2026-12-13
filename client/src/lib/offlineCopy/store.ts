/**
 * Tarayıcı kopyasının deposu (R1b-1, 2026-12-13).
 *
 * Tarayıcının kendi veritabanı IndexedDB'de tek bir tablo: anahtar → metin.
 * Kütüphane eklenmedi (kurum sahibi yalnız persist eklentisini onayladı);
 * ihtiyaç dört işlem.
 *
 * IndexedDB yoksa (eski tarayıcı, gizli pencere kısıtı, test ortamı) depo
 * `null` döner ve kopya hiç tutulmaz: uygulama bugünkü gibi çalışır.
 */

export type OfflineStore = {
  get: (key: string) => Promise<string | undefined>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
  keys: () => Promise<string[]>;
};

const DB_NAME = "orbit-tarayici-kopyasi";
const STORE_NAME = "kopya";

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("IndexedDB isteği başarısız."));
  });
}

export function openIndexedDbStore(): OfflineStore | null {
  if (typeof indexedDB === "undefined") return null;

  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains(STORE_NAME)) {
          open.result.createObjectStore(STORE_NAME);
        }
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () =>
        reject(open.error ?? new Error("Tarayıcı kopyası açılamadı."));
    });
    return dbPromise;
  };

  const withStore = async <T>(
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> => {
    const database = await db();
    return request(
      run(database.transaction(STORE_NAME, mode).objectStore(STORE_NAME))
    );
  };

  return {
    get: async key => {
      const value = await withStore("readonly", store => store.get(key));
      return typeof value === "string" ? value : undefined;
    },
    set: async (key, value) => {
      await withStore("readwrite", store => store.put(value, key));
    },
    remove: async key => {
      await withStore("readwrite", store => store.delete(key));
    },
    keys: async () => {
      const all = await withStore("readonly", store => store.getAllKeys());
      return all.filter((k): k is string => typeof k === "string");
    },
  };
}

/** Testler ve IndexedDB'siz ortamlar için bellekte depo. */
export function createMemoryStore(): OfflineStore & {
  readonly data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    get: async key => data.get(key),
    set: async (key, value) => {
      data.set(key, value);
    },
    remove: async key => {
      data.delete(key);
    },
    keys: async () => [...data.keys()],
  };
}
