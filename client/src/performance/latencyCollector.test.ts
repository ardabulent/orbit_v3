import { describe, expect, it, vi } from "vitest";
import {
  bucketOf,
  createLatencyCollector,
  MAX_OPERATIONS,
  MIN_SEND_GAP_MS,
  spreadDelay,
} from "./latencyCollector";

function setup() {
  let clock = 1_000_000;
  const send = vi.fn().mockResolvedValue(undefined);
  const collector = createLatencyCollector({ send, now: () => clock });
  return {
    send,
    collector,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe("yanıt süresi sayım çizelgesi (A3d)", () => {
  it("süreyi doğru aralığa koyar", () => {
    expect(
      [0, 199, 200, 499, 999, 2999, 7999, 8000, 60_000].map(bucketOf)
    ).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 5]);
  });

  it("aynı işlemi tek satırda sayar ve tek paket gönderir", () => {
    const { send, collector } = setup();
    collector.record("rpc/save_homework", 120);
    collector.record("rpc/save_homework", 4000);
    collector.record("tablo/students (GET)", 300);
    collector.flush();
    expect(send).toHaveBeenCalledWith([
      { operation: "rpc/save_homework", buckets: [1, 0, 0, 0, 1, 0] },
      { operation: "tablo/students (GET)", buckets: [0, 1, 0, 0, 0, 0] },
    ]);
    expect(collector.size()).toBe(0);
  });

  it("4 dakika dolmadan ikinci paketi bekletir", () => {
    const { send, collector, advance } = setup();
    collector.record("rpc/a", 10);
    collector.flush();
    collector.record("rpc/a", 10);
    advance(MIN_SEND_GAP_MS - 1);
    collector.flush();
    expect(send).toHaveBeenCalledTimes(1);
    advance(1);
    collector.flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("boşken göndermez", () => {
    const { send, collector } = setup();
    collector.flush();
    expect(send).not.toHaveBeenCalled();
  });

  it("biçimi bozuk adı ve geçersiz süreyi saymaz", () => {
    const { collector } = setup();
    collector.record("diğer", 10);
    collector.record("tablo/students?id=eq.5", 10);
    collector.record("rpc/a", Number.NaN);
    collector.record("rpc/a", -5);
    expect(collector.size()).toBe(0);
  });

  it("oturum yokken göndermez, sayıları bekletir (2026-12-23)", () => {
    let clock = 1_000_000;
    let signedIn = false;
    const send = vi.fn().mockResolvedValue(undefined);
    const collector = createLatencyCollector({
      send,
      now: () => clock,
      canSend: () => signedIn,
    });
    collector.record("rpc/a", 100);
    collector.flush();
    expect(send).not.toHaveBeenCalled();
    expect(collector.size()).toBe(1);
    // Bekleme gönderim aralığını tüketmez: oturum açılınca hemen gider.
    signedIn = true;
    clock += 1_000;
    collector.flush();
    expect(send).toHaveBeenCalledWith([
      { operation: "rpc/a", buckets: [1, 0, 0, 0, 0, 0] },
    ]);
  });

  it("en çok 60 işlem tutar", () => {
    const { collector } = setup();
    for (let i = 0; i < MAX_OPERATIONS + 10; i++)
      collector.record(`rpc/f${i}`, 10);
    expect(collector.size()).toBe(MAX_OPERATIONS);
  });

  it("gönderim zamanını tabandan başlayıp aralık içinde yayar (T3a-6)", () => {
    expect(spreadDelay(1000, 500, () => 0)).toBe(1000);
    expect(spreadDelay(1000, 500, () => 0.5)).toBe(1250);
    expect(spreadDelay(1000, 500, () => 1)).toBe(1499);
    expect(spreadDelay(1000, 500, () => -3)).toBe(1000);
    const gecikmeler = Array.from({ length: 200 }, () =>
      spreadDelay(0, 90_000)
    );
    expect(Math.min(...gecikmeler)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...gecikmeler)).toBeLessThan(90_000);
    expect(new Set(gecikmeler).size).toBeGreaterThan(100);
  });
});
