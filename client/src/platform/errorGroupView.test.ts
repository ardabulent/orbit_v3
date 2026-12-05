import { describe, expect, it } from "vitest";
import type { ClientErrorGroup } from "@/errorReporting/errorReportService";
import {
  countBySeverity,
  DEFAULT_ERROR_WINDOW_HOURS,
  ERROR_WINDOWS,
  filterBySeverity,
  groupCountsLine,
} from "./errorGroupView";

function group(ek: Partial<ClientErrorGroup> = {}): ClientErrorGroup {
  return {
    fingerprint: "Ders <n> açılamadı",
    kind: "error",
    sample: "Ders 5 açılamadı",
    occurrences: 14,
    people: 5,
    organizations: 2,
    paths: ["/ders"],
    appVersion: "abc1234",
    firstAt: "2026-12-05T08:00:00Z",
    lastAt: "2026-12-05T09:40:00Z",
    severity: "kritik",
    isNew: true,
    ...ek,
  };
}

describe("Hata Kayıtları süzgeçleri (A3c-2)", () => {
  const gruplar = [
    group(),
    group({ severity: "orta" }),
    group({ severity: "dusuk" }),
    group({ severity: "dusuk" }),
  ];

  it("varsayılan süre son 7 gün ve seçeneklerde var", () => {
    expect(DEFAULT_ERROR_WINDOW_HOURS).toBe(168);
    expect(ERROR_WINDOWS.map(w => w.hours)).toContain(
      DEFAULT_ERROR_WINDOW_HOURS
    );
  });

  it("seviyeye göre sayar", () => {
    expect(countBySeverity(gruplar)).toEqual({
      tumu: 4,
      kritik: 1,
      orta: 1,
      dusuk: 2,
    });
  });

  it("seviyeye göre süzer; 'tümü' hepsini bırakır", () => {
    expect(filterBySeverity(gruplar, "dusuk")).toHaveLength(2);
    expect(filterBySeverity(gruplar, "tumu")).toBe(gruplar);
  });

  it("sayı satırı kurumsuz hesapta kurum yazmaz", () => {
    expect(groupCountsLine(group())).toBe("14 kez · 5 kişi · 2 kurum");
    expect(groupCountsLine(group({ organizations: 0 }))).toBe(
      "14 kez · 5 kişi"
    );
    expect(groupCountsLine(group({ people: 0, organizations: 0 }))).toBe(
      "14 kez"
    );
  });
});
