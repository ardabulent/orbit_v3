import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import { describeRun, formatBytes, mapOverview } from "./dataRetentionService";

describe("Veri ve Saklama (D1)", () => {
  const simdi = new Date("2026-12-13T09:00:00Z"); // 12:00 Türkiye

  it("gece işi bugün, dün ya da tarihle yazılır", () => {
    expect(
      describeRun({ at: "2026-12-13T00:00:00Z", ok: true }, simdi)
    ).toEqual({ text: "Bugün 03:00", stale: false, ok: true });
    expect(
      describeRun({ at: "2026-12-12T00:17:00Z", ok: true }, simdi)?.text
    ).toBe("Dün 03:17");
    expect(
      describeRun({ at: "2026-12-10T00:00:00Z", ok: true }, simdi)?.text
    ).toBe("10 Aralık 03:00");
  });

  it("26 saatten eski koşu eskimiş sayılır; kayıt yoksa boş", () => {
    expect(
      describeRun({ at: "2026-12-12T06:00:00Z", ok: true }, simdi)?.stale
    ).toBe(true);
    expect(describeRun(null, simdi)).toBeNull();
    expect(describeRun({ at: "bozuk", ok: true }, simdi)).toBeNull();
  });

  it("boyut okunur yazılır", () => {
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(250_000)).toBe("244 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2,5 MB");
    expect(formatBytes(1024 ** 3)).toBe("1 GB");
  });

  it("sunucu cevabı ekran biçimine çevrilir, sayılar sayı olur", () => {
    const ozet = mapOverview({
      rules: [
        {
          key: "audit_events",
          label: "Denetim kaydı",
          description: "…",
          kept: "1 yıl",
          warns: true,
        },
      ],
      upcoming: [
        {
          key: "audit_events",
          label: "Denetim kaydı",
          count: "12" as unknown as number,
          first_at: "2027-01-02T00:00:00Z",
        },
      ],
      last_purge: null,
      last_backup: { at: "2026-12-13T00:20:00Z", ok: false },
      storage: { files: 3, bytes: "1048576" as unknown as number },
    });
    expect(ozet.upcoming[0]).toEqual({
      key: "audit_events",
      label: "Denetim kaydı",
      count: 12,
      firstAt: "2027-01-02T00:00:00Z",
    });
    expect(ozet.storage).toEqual({ files: 3, bytes: 1048576 });
    expect(ozet.lastPurge).toBeNull();
  });
});
