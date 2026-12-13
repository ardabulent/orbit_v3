import type { QueryClient } from "@tanstack/react-query";
import { classifyQueryError } from "./queryRetry";
import { fallbackRegistryFor } from "./staleFallback";

/**
 * "Sistem şu an yanıt vermiyor" durumu (R1, 2026-12-04).
 *
 * Bilgi kaynağı React Query'nin kendisi: bir sorgu ya da kayıt bütün
 * tekrarlarından sonra **geçici** bir hatayla (ağ, 5xx, zaman aşımı) biterse
 * sistem "yanıt vermiyor" sayılır; herhangi bir sorgu ya da kayıt başarıyla
 * dönünce durum kalkar. Yetki reddi ve bilinmeyen hatalar bu durumu
 * değiştirmez — onlar o ekranın kendi hatasıdır, sistemin değil.
 *
 * Durum sürerken, sekme görünürse hata almış ve ekranda açık olan sorgular
 * 30–45 sn'de bir kendiliğinden yeniden denenir. Böylece sunucu dönünce bant
 * ve hata ekranları kullanıcı bir şeye basmadan kalkar. Aralık rastgele:
 * kesinti dönüşünde bütün ekranlar aynı saniyede sormasın.
 */

export const SERVICE_PROBE_MIN_MS = 30_000;
export const SERVICE_PROBE_JITTER_MS = 15_000;

type Listener = () => void;

export type ServiceHealth = {
  isDown: () => boolean;
  subscribe: (listener: Listener) => () => void;
  /** Bir istek sonucunu bildirir (test ve kurulum için). */
  report: (outcome: "success" | { error: unknown }) => void;
  stop: () => void;
};

export function createServiceHealth(input: {
  probe: () => void;
  isVisible: () => boolean;
  random?: () => number;
}): ServiceHealth {
  const random = input.random ?? Math.random;
  const listeners = new Set<Listener>();
  let down = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const emit = () => {
    for (const listener of listeners) listener();
  };

  const stopProbe = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const scheduleProbe = () => {
    stopProbe();
    timer = setTimeout(
      () => {
        timer = null;
        if (!down) return;
        if (input.isVisible()) input.probe();
        scheduleProbe();
      },
      SERVICE_PROBE_MIN_MS + Math.round(random() * SERVICE_PROBE_JITTER_MS)
    );
  };

  const setDown = (next: boolean) => {
    if (down === next) return;
    down = next;
    if (down) scheduleProbe();
    else stopProbe();
    emit();
  };

  return {
    isDown: () => down,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    report: outcome => {
      if (outcome === "success") {
        setDown(false);
        return;
      }
      const kind = classifyQueryError(outcome.error);
      if (kind === "transient" || kind === "slow") setDown(true);
    },
    stop: () => {
      stopProbe();
      listeners.clear();
    },
  };
}

/** Sorgu ve kayıt önbelleğini dinleyerek sistem sağlığını kurar. */
export function installServiceHealth(queryClient: QueryClient): ServiceHealth {
  // R1b-1: eski veriyle dönen sorgu (`staleFallback.ts`) başarı sayılmaz ve
  // yoklamada yeniden denenir.
  const fallback = fallbackRegistryFor(queryClient);
  const health = createServiceHealth({
    isVisible: () =>
      typeof document === "undefined" || document.visibilityState === "visible",
    probe: () => {
      void queryClient.refetchQueries({
        type: "active",
        predicate: query =>
          query.state.status === "error" || fallback.has(query.queryHash),
      });
    },
  });

  queryClient.getQueryCache().subscribe(event => {
    if (event.type !== "updated") return;
    if (event.action.type === "success") {
      if (fallback.has(event.query.queryHash)) {
        health.report({ error: fallback.lastError(event.query.queryHash) });
      } else {
        health.report("success");
      }
    } else if (event.action.type === "error")
      health.report({ error: event.action.error });
  });
  queryClient.getMutationCache().subscribe(event => {
    if (event.type !== "updated") return;
    if (event.action.type === "success") health.report("success");
    else if (event.action.type === "error")
      health.report({ error: event.action.error });
  });

  return health;
}

const installed = new WeakMap<QueryClient, ServiceHealth>();

/** Her sorgu istemcisi için tek kurulum; bant bunu çağırır. */
export function serviceHealthFor(queryClient: QueryClient): ServiceHealth {
  let health = installed.get(queryClient);
  if (!health) {
    health = installServiceHealth(queryClient);
    installed.set(queryClient, health);
  }
  return health;
}
