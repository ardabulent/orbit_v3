import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Kayıt disiplini (2026-12-17, `AGENTS.md` — "Kayıt disiplini").
 *
 * T2–T3 boyunca planlar, derin araştırma raporu ve ölçüm betikleri haftalarca
 * git dışında kaldı; kurum sahibi: "bilgi kaybı bizim için büyük sorun". Kayıt
 * repoya girse bile dizine yazılmazsa bulunmaz. Bu test dizinlerin eksiksiz
 * olduğunu zorlar:
 *
 *   1. `.ai/arastirma/` altındaki her klasör dizinde (`README.md`) geçer.
 *   2. `ops/yuk/olcum/` altındaki her betik o klasörün `README.md`'sinde geçer.
 *   3. `ops/yuk/plan/` altındaki her not o klasörün `README.md`'sinde geçer.
 *   4. Her `ops/yuk/sonuc-<tarih>.md` yük testi rehberinde (`ops/yuk/README.md`)
 *      geçer.
 *   5. Kalıcı kayıtlara müşteri adı ya da sunucu adresi girmez (genel desen;
 *      müşteriye özgü adlar depo dışındaki listede).
 *
 * Yalnız varlık ölçülür; açıklamanın doğruluğu insan denetimidir.
 */

const kok = path.resolve(import.meta.dirname, "..", "..", "..");
const oku = (...p: string[]) => readFileSync(path.join(kok, ...p), "utf8");
const listele = (...p: string[]) => readdirSync(path.join(kok, ...p));

describe("kayıt disiplini: dizinler eksiksiz", () => {
  it("her araştırma klasörü araştırma dizininde geçer", () => {
    const dizin = oku(".ai", "arastirma", "README.md");
    const klasorler = readdirSync(path.join(kok, ".ai", "arastirma"), {
      withFileTypes: true,
    })
      .filter(g => g.isDirectory())
      .map(g => g.name);
    expect(klasorler.length).toBeGreaterThan(0);
    for (const ad of klasorler) expect(dizin, ad).toContain(ad);
  });

  it("her ölçüm betiği ölçüm dizininde geçer", () => {
    const dizin = oku("ops", "yuk", "olcum", "README.md");
    const betikler = listele("ops", "yuk", "olcum").filter(
      ad => ad !== "README.md"
    );
    expect(betikler.length).toBeGreaterThan(0);
    for (const ad of betikler) {
      // Bir satırda toplu anılabilir: `t8-*.sql`, `sira2.sh` – `sira4.sh`.
      const gecer =
        dizin.includes(ad) ||
        (ad.startsWith("t8-") && dizin.includes("`t8-*.sql`")) ||
        (/^sira[2-4]\.sh$/.test(ad) &&
          dizin.includes("`sira2.sh` – `sira4.sh`"));
      expect(gecer, ad).toBe(true);
    }
  });

  it("her plan notu plan dizininde geçer", () => {
    const dizin = oku("ops", "yuk", "plan", "README.md");
    for (const ad of listele("ops", "yuk", "plan").filter(
      a => a !== "README.md"
    ))
      expect(dizin, ad).toContain(ad);
  });

  it("her yük testi sonuç belgesi rehberde geçer", () => {
    const rehber = oku("ops", "yuk", "README.md");
    const sonuclar = listele("ops", "yuk").filter(a =>
      /^sonuc-\d{4}-\d{2}-\d{2}\.md$/.test(a)
    );
    expect(sonuclar.length).toBeGreaterThanOrEqual(4);
    for (const ad of sonuclar) expect(rehber, ad).toContain(ad);
  });

  it("kalıcı kayıtlara sunucu adresi girmez", () => {
    const dosyalar = [
      ...listele("ops", "yuk", "olcum").map(a => ["ops", "yuk", "olcum", a]),
      ...listele("ops", "yuk", "plan").map(a => ["ops", "yuk", "plan", a]),
      ["ops", "yuk", "TECRUBELER.md"],
      [".ai", "arastirma", "README.md"],
    ];
    // Yerel ve özel ağ adresleri (127.*, 10.*, 172.16–31.*, 192.168.*, 0.0.0.0)
    // serbest; yalnız dışarıdan erişilen adres yasak.
    const yerel =
      /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0$)/;
    for (const p of dosyalar) {
      const adresler =
        oku(...p).match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) ?? [];
      expect(
        adresler.filter(a => !yerel.test(a)),
        p.join("/")
      ).toEqual([]);
    }
  });
});
