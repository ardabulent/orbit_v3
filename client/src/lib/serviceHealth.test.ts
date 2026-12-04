import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  createServiceHealth,
  installServiceHealth,
  SERVICE_PROBE_JITTER_MS,
  SERVICE_PROBE_MIN_MS,
} from "./serviceHealth";
import { RequestTimeoutError } from "./requestTimeout";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const networkError = { message: "TypeError: Failed to fetch", code: "" };

describe("sistem sağlığı (R1)", () => {
  it("geçici hata 'yanıt vermiyor' yapar, ilk başarı kaldırır", () => {
    const health = createServiceHealth({
      probe: vi.fn(),
      isVisible: () => true,
    });
    const seen = vi.fn();
    health.subscribe(seen);

    health.report({ error: networkError });
    expect(health.isDown()).toBe(true);
    health.report({ error: new RequestTimeoutError(15_000) });
    expect(seen).toHaveBeenCalledTimes(1);

    health.report("success");
    expect(health.isDown()).toBe(false);
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it("yetki reddi ve bilinmeyen hata sistemi 'yanıt vermiyor' yapmaz", () => {
    const health = createServiceHealth({
      probe: vi.fn(),
      isVisible: () => true,
    });
    health.report({ error: { code: "42501", message: "permission denied" } });
    health.report({ error: { code: "P0001", message: "Kural" } });
    expect(health.isDown()).toBe(false);
  });

  it("durum sürerken 30–45 sn'de bir dener; görünmezken atlar; kalkınca durur", () => {
    const probe = vi.fn();
    let visible = true;
    const health = createServiceHealth({
      probe,
      isVisible: () => visible,
      random: () => 1,
    });
    health.report({ error: networkError });

    vi.advanceTimersByTime(SERVICE_PROBE_MIN_MS + SERVICE_PROBE_JITTER_MS - 1);
    expect(probe).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(probe).toHaveBeenCalledTimes(1);

    visible = false;
    vi.advanceTimersByTime(SERVICE_PROBE_MIN_MS + SERVICE_PROBE_JITTER_MS);
    expect(probe).toHaveBeenCalledTimes(1);

    health.report("success");
    visible = true;
    vi.advanceTimersByTime(
      (SERVICE_PROBE_MIN_MS + SERVICE_PROBE_JITTER_MS) * 3
    );
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("React Query önbelleğine bağlanır: tekrarları biten sorgu hatası ve başarı", async () => {
    vi.useRealTimers();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const health = installServiceHealth(queryClient);

    await queryClient
      .fetchQuery({
        queryKey: ["a"],
        queryFn: () => Promise.reject(networkError),
      })
      .catch(() => undefined);
    expect(health.isDown()).toBe(true);

    await queryClient.fetchQuery({ queryKey: ["b"], queryFn: () => 1 });
    expect(health.isDown()).toBe(false);
    health.stop();
  });
});
