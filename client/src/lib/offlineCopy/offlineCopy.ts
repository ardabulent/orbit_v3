/**
 * Tarayıcı kopyasını açan, kapatan ve silen denetçi (R1b-1, 2026-12-13).
 * Kurallar `policy.ts`'te; burada yalnız akış:
 *
 * - `begin`: kimlik çözülünce o kişinin kopyası geri yüklenir, sonra her
 *   önbellek değişikliği (en çok iki saniyede bir) kopyaya yazılır.
 * - `end`: çıkış, hareketsizlik, hesap değiştirme — bütün kopyalar silinir.
 * - Kimlik kopyası: kesintide sayfa yenilenirse uygulamanın "hizmet yok"
 *   ekranında kalmaması için (`AuthProvider`).
 *
 * Kopya bir kolaylıktır: okuma ya da yazma hatası girişi ve ekranları asla
 * durdurmaz; hata konsola yazılır ve kopya o an devre dışı kalır.
 */
import type { QueryClient } from "@tanstack/react-query";
import {
  persistQueryClientRestore,
  persistQueryClientSubscribe,
  type PersistedClient,
  type Persister,
} from "@tanstack/react-query-persist-client";
import type { AuthIdentity } from "@/auth/types";
import {
  OFFLINE_COPY_KEY_PREFIX,
  OFFLINE_COPY_MAX_AGE_MS,
  OFFLINE_COPY_MAX_BYTES,
  assuranceLevelOf,
  canUseStoredIdentity,
  isIdentityKept,
  offlineCopyKey,
  offlineIdentityKey,
  shouldKeepQuery,
  type StoredIdentity,
} from "./policy";
import { isDemoMode } from "@/auth/runtime";
import { fallbackRegistryFor } from "@/lib/staleFallback";
import { openIndexedDbStore, type OfflineStore } from "./store";

export const OFFLINE_COPY_THROTTLE_MS = 2000;

/**
 * Sorgu verisinde `Map` ve `Set` var (ör. velinin taksitleri plan kimliğine
 * göre `Map`). Düz `JSON.stringify` ikisini de `{}` yazar; kopyadan dönen
 * veride `.get` olmaz ve ekran çöker. Türü etiketle yazılır, okurken geri
 * kurulur.
 */
const TYPE_TAG = "__orbitKopyaTuru";

function encodeCollections(_key: string, value: unknown): unknown {
  if (value instanceof Map)
    return { [TYPE_TAG]: "Map", entries: [...value.entries()] };
  if (value instanceof Set) return { [TYPE_TAG]: "Set", values: [...value] };
  return value;
}

function decodeCollections(_key: string, value: unknown): unknown {
  if (value && typeof value === "object" && TYPE_TAG in value) {
    const tagged = value as Record<string, unknown>;
    if (tagged[TYPE_TAG] === "Map" && Array.isArray(tagged.entries))
      return new Map(tagged.entries as [unknown, unknown][]);
    if (tagged[TYPE_TAG] === "Set" && Array.isArray(tagged.values))
      return new Set(tagged.values);
  }
  return value;
}

function warn(action: string, error: unknown) {
  // Kişisel veri yok: yalnız işlemin adı ve hatanın türü.
  const kind = error instanceof Error ? error.name : typeof error;
  console.warn(`Tarayıcı kopyası: ${action} başarısız (${kind}).`);
}

/**
 * Persister: kopyayı tek anahtarda tutar, sık yazmayı seyreltir ve tavanı
 * aşan kopyayı yazmak yerine eskisini de siler (yarım ya da eski kopya
 * kalmasın).
 */
export function createOfflinePersister(input: {
  store: OfflineStore;
  userId: string;
  throttleMs?: number;
  maxBytes?: number;
  now?: () => number;
  /**
   * Sorgunun gerçek okunma anı (kesintide eski veriyle dönen sorgu için
   * `staleFallback`'in işaret saati). React Query o dönüşü "şimdi okundu"
   * sayar; kopyaya o saatle yazılsaydı 12 saat sınırı uzardı.
   */
  readAt?: (queryHash: string) => number | null;
}): Persister & {
  flush: () => Promise<void>;
  cancel: () => void;
  restoredHashes: () => ReadonlySet<string>;
} {
  const { store, userId } = input;
  const key = offlineCopyKey(userId);
  const throttleMs = input.throttleMs ?? OFFLINE_COPY_THROTTLE_MS;
  const maxBytes = input.maxBytes ?? OFFLINE_COPY_MAX_BYTES;
  const now = input.now ?? Date.now;
  let restored: ReadonlySet<string> = new Set();
  let pending: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const write = async () => {
    timer = null;
    const raw = pending;
    pending = null;
    if (!raw) return;
    const next: PersistedClient = {
      ...raw,
      clientState: {
        ...raw.clientState,
        queries: raw.clientState.queries.map(query => {
          const at = input.readAt?.(query.queryHash);
          return typeof at === "number"
            ? { ...query, state: { ...query.state, dataUpdatedAt: at } }
            : query;
        }),
      },
    };
    const text = JSON.stringify(next, encodeCollections);
    if (text.length > maxBytes) {
      await store.remove(key);
      return;
    }
    await store.set(key, text);
  };

  return {
    persistClient: client => {
      pending = client;
      timer ??= setTimeout(() => {
        write().catch((error: unknown) => warn("yazma", error));
      }, throttleMs);
    },
    restoreClient: async () => {
      const text = await store.get(key);
      if (!text) return undefined;
      const client = JSON.parse(text, decodeCollections) as PersistedClient;
      // Kopyanın saati her yazımda yenilenir; 12 saat sınırı her sorgunun
      // kendi okunma zamanına da uygulanır, yoksa uzun kesintide kopyadan
      // geri gelen veri yeniden yazılıp sınırı aşardı.
      const oldest = now() - OFFLINE_COPY_MAX_AGE_MS;
      const queries = client.clientState.queries.filter(
        query => query.state.dataUpdatedAt >= oldest
      );
      restored = new Set(queries.map(query => query.queryHash));
      return {
        ...client,
        clientState: {
          ...client.clientState,
          queries,
        },
      };
    },
    removeClient: async () => {
      pending = null;
      if (timer) clearTimeout(timer);
      timer = null;
      await store.remove(key);
    },
    flush: async () => {
      if (timer) clearTimeout(timer);
      await write();
    },
    /** Son geri yüklemede kopyadan gelen sorgular. */
    restoredHashes: () => restored,
    /** Bekleyen yazmayı bırakır (çıkışta silinen kopya geri yazılmasın). */
    cancel: () => {
      pending = null;
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

export type OfflineCopy = {
  /** Kişinin kopyasını geri yükler ve yazmaya başlar. */
  begin: (
    queryClient: QueryClient,
    identity: AuthIdentity,
    accessToken: string,
    options?: { fromCopy?: boolean }
  ) => Promise<void>;
  /** Kopyayı durdurur ve bütün kişilerin kopyalarını siler. */
  end: () => Promise<void>;
  /** Kesintide kullanılabilecek kimlik kopyası (yoksa `null`). */
  storedIdentity: (input: {
    userId: string;
    accessToken: string;
  }) => Promise<AuthIdentity | null>;
};

export function createOfflineCopy(input: {
  store: OfflineStore | null;
  buster: string;
  now?: () => number;
}): OfflineCopy {
  const { store, buster } = input;
  const now = input.now ?? Date.now;
  let stopWriting: (() => void) | null = null;
  let cancelWrite: (() => void) | null = null;
  let activeUserId: string | null = null;
  // Her başlatma ve durdurma sayacı ilerletir; araya başka bir çağrı girmiş
  // eski bir `begin` kaldığı yerden devam etmez.
  let generation = 0;

  const stop = () => {
    generation++;
    stopWriting?.();
    stopWriting = null;
    cancelWrite?.();
    cancelWrite = null;
    activeUserId = null;
  };

  const eraseWhere = async (match: (key: string) => boolean) => {
    if (!store) return;
    const keys = await store.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith(OFFLINE_COPY_KEY_PREFIX) && match(key))
        .map(key => store.remove(key))
    );
  };
  const eraseAll = () => eraseWhere(() => true);

  return {
    begin: async (queryClient, identity, accessToken, options) => {
      if (!store) return;
      if (!isIdentityKept(identity)) {
        // Kilitli ya da operatör: kopya tutulmaz, eskisi de kalmaz.
        stop();
        await eraseAll().catch((error: unknown) => warn("silme", error));
        return;
      }
      // Kimlik kopyası yalnız sunucudan gerçekten okunan kimlikle yenilenir;
      // kopyadan açılan oturum 12 saatlik süreyi uzatamaz.
      const saveIdentity = async () => {
        if (options?.fromCopy) return;
        const stored: StoredIdentity = {
          savedAt: now(),
          assurance: assuranceLevelOf(accessToken),
          identity,
        };
        await store.set(
          offlineIdentityKey(identity.userId),
          JSON.stringify(stored)
        );
      };
      if (activeUserId === identity.userId) {
        await saveIdentity().catch((error: unknown) =>
          warn("kimlik yazma", error)
        );
        return;
      }
      stop();
      const mine = generation;
      const userId = identity.userId;
      activeUserId = userId;
      const own = new Set([offlineCopyKey(userId), offlineIdentityKey(userId)]);
      // Başka birinin kopyası bu bilgisayarda kalmasın.
      await eraseWhere(key => !own.has(key)).catch((error: unknown) =>
        warn("silme", error)
      );
      if (generation !== mine) return;
      const fallback = fallbackRegistryFor(queryClient);
      const persister = createOfflinePersister({
        store,
        userId,
        now,
        readAt: fallback.sinceOf,
      });
      try {
        await persistQueryClientRestore({
          queryClient,
          persister,
          buster,
          maxAge: OFFLINE_COPY_MAX_AGE_MS,
        });
      } catch (error) {
        warn("geri yükleme", error);
      }
      // Kopyadan gelen veri eski: ekranda olanlar hemen yeniden sorulur.
      // Sunucu varsa tazelenir; yoksa `staleFallback` onu "şu saatteki
      // bilgi" diye işaretler (sorgu kopya gelmeden hata almış olabilir).
      const restoredHashes = persister.restoredHashes();
      if (restoredHashes.size > 0 && generation === mine) {
        void queryClient
          .invalidateQueries(
            { predicate: query => restoredHashes.has(query.queryHash) },
            { cancelRefetch: false }
          )
          .catch((error: unknown) => warn("tazeleme", error));
      }
      // Araya çıkış girdiyse (`end`) kimlik yazılmaz, yazma başlamaz.
      if (generation !== mine) return;
      try {
        await saveIdentity();
      } catch (error) {
        warn("kimlik yazma", error);
      }
      if (generation !== mine) {
        // Kimlik yazılırken çıkış geldi: silme ondan önce koşmuş olabilir.
        await store
          .remove(offlineIdentityKey(userId))
          .catch((error: unknown) => warn("silme", error));
        return;
      }
      cancelWrite = persister.cancel;
      stopWriting = persistQueryClientSubscribe({
        queryClient,
        persister,
        buster,
        dehydrateOptions: {
          shouldDehydrateQuery: query => shouldKeepQuery(query, now()),
        },
      });
    },
    end: async () => {
      stop();
      await eraseAll().catch((error: unknown) => warn("silme", error));
    },
    storedIdentity: async ({ userId, accessToken }) => {
      if (!store) return null;
      try {
        const text = await store.get(offlineIdentityKey(userId));
        if (!text) return null;
        const stored = JSON.parse(text) as StoredIdentity;
        return canUseStoredIdentity({ stored, userId, accessToken, now: now() })
          ? stored.identity
          : null;
      } catch (error) {
        warn("kimlik okuma", error);
        return null;
      }
    },
  };
}

/** Uygulamanın tek kopyası. Demo derlemesinde kopya yok (veri zaten yerel). */
export const appOfflineCopy: OfflineCopy = createOfflineCopy({
  store: isDemoMode ? null : openIndexedDbStore(),
  buster:
    typeof __ORBIT_APP_VERSION__ === "string" ? __ORBIT_APP_VERSION__ : "yerel",
});
