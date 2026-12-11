import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * C6a (2026-12-12): geri alınabilir göç kuralı.
 *
 * Kademeli yayında bir sürüm canlıda sorun çıkarırsa site bir önceki sürüme
 * tek tıkla döner, veritabanı dönmez: Supabase göçleri yalnız ileri uygular.
 * Bu yüzden her yeni göç, kendisini geri alan SQL'i ya da neden geri
 * alınamadığını baştan yazar. Kural bu tarihten sonraki göçlere uygulanır;
 * eskiler geriye dönük yazılmaz. Tarif: `ops/yayin.md` → "Geri alma".
 */

const KURAL_BASLANGICI = "20270120000000";
const kok = path.resolve(import.meta.dirname, "..", "..", "migrations");

const yeniGocler = readdirSync(kok)
  .filter(ad => ad.endsWith(".sql"))
  .filter(ad => ad.slice(0, 14) > KURAL_BASLANGICI);

describe("every migration after C6a says how to undo it", () => {
  it("the rule's start is an existing migration", () => {
    expect(readdirSync(kok).some(ad => ad.startsWith(KURAL_BASLANGICI))).toBe(
      true
    );
  });

  it.each(yeniGocler.length ? yeniGocler : ["(henüz yeni göç yok)"])(
    "%s",
    ad => {
      if (!ad.endsWith(".sql")) return;
      const icerik = readFileSync(path.join(kok, ad), "utf8");
      const bolum = icerik.match(/^-- GERİ ALMA:([^\n]*(?:\n--[^\n]*)*)/m);
      expect(bolum, "başta bir `-- GERİ ALMA:` bölümü olmalı").not.toBeNull();
      // Boş başlık yetmez: en az bir cümle ya da SQL.
      expect(bolum?.[1].replace(/--/g, "").trim().length ?? 0).toBeGreaterThan(
        10
      );
    }
  );
});
