/**
 * Kesintide son veriyi göstermek (R1b-1, kurum sahibi onayı 2026-12-13).
 *
 * Sorun: ekranlar sorgu hata verince ellerindeki veriyi değil hata kutusunu
 * çiziyor (117 yer). Supabase düşünce, sayfa açıkken bile, her yenilemede
 * dolu ekran "yüklenemedi"ye dönüyordu.
 *
 * Çözüm tek yerde: sorgu sunucuya **ulaşamazsa** (ağ hatası, 5xx, süre
 * sınırı) ve önbellekte o sorgunun verisi varsa, hata yerine o veri döner ve
 * sorgu "eski veriyle duruyor" diye işaretlenir. Bant (`ConnectionBanner`)
 * en eski işaretin saatini yazar: "Gösterilen bilgiler 14:32 itibarıyla".
 *
 * Yetki hatası, sorgu süre sınırı (57014) ve bilinmeyen hatalar eskisi gibi
 * hata olarak kalır: bunlar "sunucu yok" değil, cevabın kendisidir.
 *
 * Sağlık izleyicisi (`serviceHealth.ts`) işaretli sorgunun "başarısını"
 * başarı saymaz ve yoklamada bu sorguları da yeniden dener; sunucu dönünce
 * gerçek veri gelir ve işaret kalkar.
 */
import type { QueryClient, QueryFunction } from "@tanstack/react-query";
import { classifyQueryError } from "./queryRetry";

type Listener = () => void;

export type FallbackRegistry = {
  /** Sorgu eski veriyle döndü; `since` verinin gerçek okunduğu an. */
  mark: (queryHash: string, since: number, error: unknown) => void;
  /** Sorgu sunucudan gerçekten okundu. */
  clear: (queryHash: string) => void;
  has: (queryHash: string) => boolean;
  /** İşaretli sorgunun verisinin gerçekten okunduğu an; işaret yoksa `null`. */
  sinceOf: (queryHash: string) => number | null;
  lastError: (queryHash: string) => unknown;
  /** Gösterilen en eski verinin zamanı; işaret yoksa `null`. */
  oldestSince: () => number | null;
  subscribe: (listener: Listener) => () => void;
};

export function createFallbackRegistry(): FallbackRegistry {
  const marks = new Map<string, { since: number; error: unknown }>();
  const listeners = new Set<Listener>();
  let oldest: number | null = null;
  const recompute = () => {
    let next: number | null = null;
    for (const { since } of marks.values()) {
      if (next === null || since < next) next = since;
    }
    if (next !== oldest) {
      oldest = next;
      for (const listener of listeners) listener();
    }
  };
  return {
    mark: (queryHash, since, error) => {
      const previous = marks.get(queryHash);
      // İlk işaretin saati korunur: veri o andan beri eski.
      marks.set(queryHash, { since: previous?.since ?? since, error });
      recompute();
    },
    clear: queryHash => {
      if (marks.delete(queryHash)) recompute();
    },
    has: queryHash => marks.has(queryHash),
    sinceOf: queryHash => marks.get(queryHash)?.since ?? null,
    lastError: queryHash => marks.get(queryHash)?.error,
    oldestSince: () => oldest,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Bu hata "sunucuya ulaşılamadı" mı (eldeki veri gösterilebilir mi)? */
export function isUnreachable(error: unknown): boolean {
  const kind = classifyQueryError(error);
  return kind === "transient" || kind === "slow";
}

function isAbort(error: unknown, signal: AbortSignal | undefined): boolean {
  if (signal?.aborted) return true;
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Kuralı bir sorgu istemcisine kurar. `defaultQueryOptions`, React Query'nin
 * her sorgu için çağırdığı birleştirme noktasıdır; sorgu fonksiyonu orada bir
 * kez sarılır (aynı fonksiyon için aynı sarmalayıcı).
 *
 * Sayfa sayfa yüklenen sorgular (`getNextPageParam`: denetim kaydı, platform
 * listeleri) sarılmaz: önbellekteki veri bütün sayfalardır, tek sayfanın
 * yerine konamaz.
 */
export function installStaleFallback(client: QueryClient): FallbackRegistry {
  const registry = createFallbackRegistry();
  const wrapped = new WeakMap<object, QueryFunction>();
  // Seçenekler birden fazla kez birleştirilir (gözlemci zaten birleşmiş
  // seçeneği yeniden verir); sarmalayıcı bir daha sarılmamalı, yoksa dıştaki
  // içtekinin koyduğu işareti "başarılı" sanıp siler (tarayıcıda ölçüldü).
  const wrappers = new WeakSet<object>();
  const cache = client.getQueryCache();

  const wrap =
    (original: QueryFunction): QueryFunction =>
    async context => {
      const queryHash = cache.find({
        queryKey: context.queryKey,
        exact: true,
      })?.queryHash;
      try {
        const data: unknown = await original(context);
        if (queryHash) registry.clear(queryHash);
        return data;
      } catch (error) {
        if (
          !queryHash ||
          isAbort(error, context.signal) ||
          !isUnreachable(error)
        ) {
          throw error;
        }
        const query = cache.get(queryHash);
        if (!query || query.state.data === undefined) throw error;
        registry.mark(queryHash, query.state.dataUpdatedAt, error);
        return query.state.data;
      }
    };

  const base = client.defaultQueryOptions.bind(client);
  client.defaultQueryOptions = ((options: Parameters<typeof base>[0]) => {
    const merged = base(options);
    const original = merged.queryFn;
    if (
      typeof original !== "function" ||
      wrappers.has(original) ||
      "getNextPageParam" in merged
    ) {
      return merged;
    }
    let wrapper = wrapped.get(original);
    if (!wrapper) {
      wrapper = wrap(original as QueryFunction);
      wrapped.set(original, wrapper);
      wrappers.add(wrapper);
    }
    merged.queryFn = wrapper as typeof merged.queryFn;
    return merged;
  }) as typeof client.defaultQueryOptions;

  // Önbellekten çıkan sorgunun işareti kalmasın (çıkış, kurum değişimi).
  cache.subscribe(event => {
    if (event.type === "removed") registry.clear(event.query.queryHash);
  });

  registries.set(client, registry);
  return registry;
}

const registries = new WeakMap<QueryClient, FallbackRegistry>();

/** Kurulmuş kayıt; kurulmamışsa (testler) boş bir kayıt. */
export function fallbackRegistryFor(client: QueryClient): FallbackRegistry {
  let registry = registries.get(client);
  if (!registry) {
    registry = createFallbackRegistry();
    registries.set(client, registry);
  }
  return registry;
}
