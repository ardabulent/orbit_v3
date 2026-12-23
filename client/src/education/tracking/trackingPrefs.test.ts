import { describe, expect, it, vi } from "vitest";
import {
  parseTrackingPrefs,
  readTrackingPrefs,
  trackingPrefsKey,
  writeTrackingPrefs,
} from "./trackingPrefs";

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    map,
  };
};

describe("trackingPrefs", () => {
  it("yazılan tercih aynı kişi için geri okunur, aynı kurumdaki başka kişiye geçmez", () => {
    const storage = memory();
    const prefs = {
      criterion: "attendance_pct" as const,
      limits: { attendance_pct: { risk: 75, safe: 85 } },
      weeks: 8 as const,
    };
    expect(writeTrackingPrefs(storage, "org-1:uye-1", prefs)).toBe(true);
    expect(readTrackingPrefs(storage, "org-1:uye-1")).toEqual(prefs);
    expect(readTrackingPrefs(storage, "org-1:uye-2")).toBeNull();
  });

  it("bozuk ya da yabancı kayıt yok sayılır", () => {
    const storage = memory();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    storage.setItem("orbit:takip:org-1", "{bozuk");
    expect(readTrackingPrefs(storage, "org-1")).toBeNull();
    storage.setItem(
      "orbit:takip:org-1",
      JSON.stringify({ criterion: "uydurma", limits: {} })
    );
    expect(readTrackingPrefs(storage, "org-1")).toBeNull();
    warn.mockRestore();
  });

  it("geçersiz sınırlar ayıklanır, geçerliler kalır", () => {
    const storage = memory();
    storage.setItem(
      "orbit:takip:org-1",
      JSON.stringify({
        criterion: "overall",
        limits: {
          attendance_pct: { risk: 80, safe: 90 },
          late_count: { risk: "3", safe: 1 },
          uydurma: { risk: 1, safe: 2 },
        },
      })
    );
    expect(readTrackingPrefs(storage, "org-1")).toEqual({
      criterion: "overall",
      limits: { attendance_pct: { risk: 80, safe: 90 } },
    });
  });

  it("depo yoksa ya da hata verirse okunmaz, yazma false döner", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(readTrackingPrefs(undefined, "org-1")).toBeNull();
    const broken = {
      getItem: () => {
        throw new Error("engelli");
      },
      setItem: () => {
        throw new Error("dolu");
      },
    };
    expect(readTrackingPrefs(broken, "org-1")).toBeNull();
    expect(
      writeTrackingPrefs(broken, "org-1", { criterion: "overall", limits: {} })
    ).toBe(false);
    warn.mockRestore();
  });
});

describe("hesaptaki seçim (2026-12-23)", () => {
  it("hesaptan gelen ham değer aynı kurallarla ayrıştırılır", () => {
    expect(
      parseTrackingPrefs({
        criterion: "net_avg",
        limits: {
          net_avg: { risk: 20, safe: 40 },
          bilinmeyen: { risk: 1, safe: 2 },
        },
        weeks: 8,
        fazlalik: true,
      })
    ).toEqual({
      criterion: "net_avg",
      limits: { net_avg: { risk: 20, safe: 40 } },
      weeks: 8,
    });
    expect(parseTrackingPrefs({ criterion: "uydurma", limits: {} })).toBeNull();
    expect(parseTrackingPrefs([1, 2])).toBeNull();
  });

  it("aynı seçim alan ve ölçüt sırasından bağımsız aynı anahtarı verir", () => {
    const a = trackingPrefsKey({
      criterion: "overall",
      limits: {
        late_count: { risk: 3, safe: 1 },
        attendance_pct: { risk: 70, safe: 85 },
      },
      weeks: 4,
    });
    const b = trackingPrefsKey({
      weeks: 4,
      limits: {
        attendance_pct: { safe: 85, risk: 70 },
        late_count: { safe: 1, risk: 3 },
      },
      criterion: "overall",
    });
    expect(a).toBe(b);
    expect(
      trackingPrefsKey({ criterion: "overall", limits: {}, weeks: 8 })
    ).not.toBe(a);
  });
});
