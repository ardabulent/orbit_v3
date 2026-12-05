import { supabase } from "@/lib/supabaseClient";
import type { LatencySample } from "./latencyCollector";

/**
 * Yanıt süresi verisinin sunucuyla konuşan tek yeri (A3d, 2026-12-05).
 */

export async function sendLatencySamples(
  samples: LatencySample[]
): Promise<void> {
  const { error } = await supabase.rpc("report_request_latency", { samples });
  if (error) {
    console.warn("[yanıt-süresi] Sunucuya yazılamadı:", error.code);
  }
}

export type RequestLatencyRow = {
  operation: string;
  calls: number;
  /** Tipik bekleme: isteklerin yarısı bu sürenin altında. */
  p50Ms: number | null;
  /** Yavaş uç: isteklerin %95'i bu sürenin altında. null = 8 sn'nin üstü. */
  p95Ms: number | null;
  /** Altı aralığın sayısı: <0,2 · <0,5 · <1 · <3 · <8 · 8+ sn. */
  buckets: number[];
  lastHour: string;
};

export async function loadRequestLatency(
  windowHours: number
): Promise<RequestLatencyRow[]> {
  const { data, error } = await supabase.rpc("list_request_latency", {
    window_hours: windowHours,
  });
  if (error) {
    throw new Error("Yanıt süreleri yüklenemedi.", { cause: error });
  }
  return ((data ?? []) as Record<string, unknown>[]).map(row => ({
    operation: String(row.operation ?? ""),
    calls: Number(row.calls ?? 0),
    p50Ms: row.p50_ms == null ? null : Number(row.p50_ms),
    p95Ms: row.p95_ms == null ? null : Number(row.p95_ms),
    buckets: Array.isArray(row.buckets) ? row.buckets.map(Number) : [],
    lastHour: String(row.last_hour),
  }));
}
