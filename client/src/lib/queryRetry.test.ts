import { describe, expect, it } from "vitest";
import { jitteredRetryDelayMs, reconnectStaggerMs } from "./jitter";
import {
  classifyQueryError,
  queryRetryDelayMs,
  shouldRetryQuery,
} from "./queryRetry";
import { RequestTimeoutError } from "./requestTimeout";

describe("classifyQueryError (R1)", () => {
  it("yetki hataları hiç tekrar denenmez", () => {
    expect(classifyQueryError({ status: 401 })).toBe("never");
    expect(classifyQueryError({ status: 403 })).toBe("never");
    expect(classifyQueryError({ code: "42501", message: "izin yok" })).toBe(
      "never"
    );
    expect(classifyQueryError({ code: "PGRST301" })).toBe("never");
  });

  it("veritabanı süre sınırı (57014) tekrar denenmez — yükü katlar", () => {
    expect(
      classifyQueryError({
        code: "57014",
        message: "canceling statement due to statement timeout",
      })
    ).toBe("never");
  });

  it("ağ, zaman aşımı, bağlantı havuzu ve ağ geçidi hataları geçicidir", () => {
    // PostgREST istemcisinin ağ hatasını sardığı biçim
    expect(
      classifyQueryError({ message: "TypeError: Failed to fetch", code: "" })
    ).toBe("transient");
    expect(classifyQueryError(new RequestTimeoutError(15_000))).toBe("slow");
    expect(
      classifyQueryError({
        message: "RequestTimeoutError: Sunucu 15 saniyede yanıt vermedi.",
        code: "",
      })
    ).toBe("slow");
    expect(classifyQueryError({ code: "PGRST003", message: "pool" })).toBe(
      "transient"
    );
    expect(classifyQueryError({ status: 503 })).toBe("transient");
    expect(classifyQueryError({ message: "502 Bad Gateway" })).toBe(
      "transient"
    );
  });

  it("veritabanının Türkçe kural uyarısı ve diğerleri bilinmeyendir", () => {
    expect(
      classifyQueryError({ code: "P0001", message: "Bağlama kodu geçersiz." })
    ).toBe("unknown");
    expect(classifyQueryError(null)).toBe("unknown");
  });
});

describe("sarılı hata (servislerin Türkçe hatası, cause zinciri)", () => {
  it("asıl hata zaman aşımıysa yavaş sayılır", () => {
    const wrapped = new Error("Sınıf listesi yüklenemedi.", {
      cause: {
        message: "RequestTimeoutError: Sunucu 15 saniyede yanıt vermedi.",
        code: "",
      },
    });
    expect(classifyQueryError(wrapped)).toBe("slow");
  });

  it("asıl hata RLS reddiyse hiç tekrar denenmez", () => {
    const wrapped = new Error("Sınıf listesi yüklenemedi.", {
      cause: { code: "42501", message: "permission denied" },
    });
    expect(classifyQueryError(wrapped)).toBe("never");
  });

  it("sebepsiz Türkçe hata bilinmeyendir", () => {
    expect(classifyQueryError(new Error("Sınıf listesi yüklenemedi."))).toBe(
      "unknown"
    );
  });
});

describe("shouldRetryQuery", () => {
  it("geçici hata 2 kez tekrar edilir", () => {
    const error = { message: "TypeError: Failed to fetch" };
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(false);
  });

  it("zaman aşımı yalnız 1 kez (her deneme 15 sn bekletir)", () => {
    const error = new RequestTimeoutError(15_000);
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });

  it("bilinmeyen hata eskisi gibi 1 kez", () => {
    const error = { code: "P0001", message: "Kural" };
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });

  it("yetki hatası hiç", () => {
    expect(shouldRetryQuery(0, { status: 403 })).toBe(false);
  });
});

describe("rastgele aralıklar", () => {
  it("1. tekrar 1–2 sn, 2. ve sonrası 3–6 sn", () => {
    expect(jitteredRetryDelayMs(0, () => 0)).toBe(1000);
    expect(jitteredRetryDelayMs(0, () => 0.999)).toBeLessThanOrEqual(2000);
    expect(jitteredRetryDelayMs(1, () => 0)).toBe(3000);
    expect(jitteredRetryDelayMs(1, () => 1)).toBe(6000);
    expect(jitteredRetryDelayMs(5, () => 0)).toBe(3000);
    expect(jitteredRetryDelayMs(-1, () => 0)).toBe(1000);
  });

  it("gerçek rastgelelikle iki ekran aynı anda denemez (dağılım)", () => {
    const delays = new Set(
      Array.from({ length: 50 }, () => queryRetryDelayMs(0))
    );
    expect(delays.size).toBeGreaterThan(10);
    for (const d of delays) {
      expect(d).toBeGreaterThanOrEqual(1000);
      expect(d).toBeLessThanOrEqual(2000);
    }
  });

  it("kesinti sonrası tazeleme 0–10 sn arasına yayılır", () => {
    expect(reconnectStaggerMs(() => 0)).toBe(0);
    expect(reconnectStaggerMs(() => 1)).toBe(10_000);
  });
});
