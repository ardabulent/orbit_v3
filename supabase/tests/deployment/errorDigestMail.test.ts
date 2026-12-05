import { describe, expect, it } from "vitest";
import {
  type Digest,
  type DigestGroup,
  digestMail,
  digestSubject,
  EN_FAZLA_GRUP,
  sameSecret,
} from "../../functions/_shared/errorDigestMail";

/**
 * Saatlik hata özetinin e-postası (A3c, 2026-12-05).
 *
 * Gruplama ve seviye veritabanında sınanır (`error_digest.test.sql`); burası
 * yalnız e-postanın metnini sınar: konu satırı, sıra, kaçış, sınır.
 */

function grup(ek: Partial<DigestGroup> = {}): DigestGroup {
  return {
    fingerprint: "Ders <n> açılamadı",
    kind: "error",
    sample: "Ders 5 açılamadı",
    occurrences: 3,
    people: 3,
    paths: ["/ders"],
    organizations: ["Özet Kurumu"],
    app_version: "abc1234",
    severity: "kritik",
    is_new: true,
    ...ek,
  };
}

function ozet(groups: DigestGroup[]): Digest {
  return {
    since: "2026-12-05T08:23:00Z",
    until: "2026-12-05T09:23:00Z",
    groups,
  };
}

describe("hata özeti e-postası", () => {
  it("konu satırı grup, kritik ve yeni sayısını söyler", () => {
    expect(
      digestSubject(ozet([grup(), grup({ severity: "orta", is_new: false })]))
    ).toBe("ORBIT: 2 hata grubu (1 kritik, 1 yeni)");
    expect(
      digestSubject(ozet([grup({ severity: "dusuk", is_new: false })]))
    ).toBe("ORBIT: 1 hata grubu");
  });

  it("aralık Türkiye saatiyle yazılır", () => {
    const { text } = digestMail("a@example.test", ozet([grup()]));
    expect(text).toContain("05.12 11:23 – 05.12 12:23 (Türkiye saati)");
  });

  it("her grup seviye, örnek mesaj, sayılar ve yer taşır", () => {
    const { text } = digestMail("a@example.test", ozet([grup()]));
    expect(text).toContain("🔴 Kritik · YENİ · hata");
    expect(text).toContain("Ders 5 açılamadı");
    expect(text).toContain("3 kez · 3 kişi · Özet Kurumu");
    expect(text).toContain("Sayfa: /ders · Sürüm: abc1234");
  });

  it("mesajdaki HTML kaçırılır", () => {
    const { html } = digestMail(
      "a@example.test",
      ozet([grup({ sample: "<img src=x onerror=alert(1)>" })])
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it(`en fazla ${EN_FAZLA_GRUP} grup gösterilir, kalanı söylenir`, () => {
    const cok = Array.from({ length: EN_FAZLA_GRUP + 4 }, (_, i) =>
      grup({ sample: `hata ${i}` })
    );
    const { text } = digestMail("a@example.test", ozet(cok));
    expect(text).toContain(`hata ${EN_FAZLA_GRUP - 1}`);
    expect(text).not.toContain(`hata ${EN_FAZLA_GRUP}\n`);
    expect(text).toContain("…ve 4 grup daha.");
  });

  it("parola karşılaştırması tam eşleşme ister", () => {
    const p = "a".repeat(40);
    expect(sameSecret(p, p)).toBe(true);
    expect(sameSecret(p.slice(0, 39), p)).toBe(false);
    expect(sameSecret(`${p}b`, p)).toBe(false);
    expect(sameSecret("", p)).toBe(false);
  });
});
