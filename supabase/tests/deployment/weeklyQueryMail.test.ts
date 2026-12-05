import { describe, expect, it } from "vitest";
import {
  sureYaz,
  weeklyQueryMail,
  weeklyQuerySubject,
  type WeeklyQueryReport,
} from "../../functions/_shared/weeklyQueryMail";

/** Haftalık yavaş sorgu özetinin e-postası (A3e, 2026-12-05). */

function rapor(ek: Partial<WeeklyQueryReport> = {}): WeeklyQueryReport {
  return {
    since: "2026-11-30T06:07:00Z",
    until: "2026-12-07T06:07:00Z",
    first: false,
    total_ms: 125_400,
    queries: [
      {
        query: "select * from public.list_reports($1)",
        role: "uygulama (oturumlu)",
        calls: 12_345,
        mean_ms: 4.2,
        total_ms: 51_849,
        share: 41.3,
      },
    ],
    ...ek,
  };
}

describe("haftalık sorgu özeti e-postası", () => {
  it("konu satırı haftanın aralığını söyler", () => {
    expect(weeklyQuerySubject(rapor())).toBe(
      "ORBIT: haftalık sorgu özeti (30.11 – 07.12)"
    );
  });

  it("süreyi okunur yazar", () => {
    expect(sureYaz(0.44)).toBe("0,4 ms");
    expect(sureYaz(950)).toBe("950 ms");
    expect(sureYaz(51_849)).toBe("51,8 sn");
  });

  it("her sorgu: rol, çağrı, ortalama, toplam ve pay", () => {
    const { text, html } = weeklyQueryMail("a@example.test", rapor());
    expect(text).toContain("toplam 125,4 sn harcadı");
    expect(text).toContain(
      "1. uygulama (oturumlu) · 12.345 çağrı · ortalama 4,2 ms · toplam 51,8 sn (%41,3)"
    );
    expect(text).toContain("select * from public.list_reports($1)");
    expect(html).toContain("Haftalık sorgu özeti");
  });

  it("ilk özet karşılaştırma olmadığını söyler", () => {
    const { text } = weeklyQueryMail("a@example.test", rapor({ first: true }));
    expect(text).toContain("İlk özet");
  });

  it("boş haftada da okunur", () => {
    const { text } = weeklyQueryMail(
      "a@example.test",
      rapor({ queries: [], total_ms: 0 })
    );
    expect(text).toContain("Bu hafta ölçülen sorgu yok.");
  });

  it("sorgu metnindeki HTML kaçırılır", () => {
    const r = rapor();
    r.queries[0].query = "select '<b>' from t where x < $1";
    expect(weeklyQueryMail("a@example.test", r).html).toContain("&lt;b&gt;");
  });
});
