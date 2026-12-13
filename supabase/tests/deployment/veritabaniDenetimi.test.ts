import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Haftalık veritabanı denetimi (2026-12-13) canlıya bağlanır. Bu test,
 * denetimin yalnız okuduğunu ve canlının adresinin ortak sunucuya gitmediğini
 * depo düzeyinde zorlar: biri ileride "küçük bir düzeltme" eklerse burada düşer.
 */

const kok = path.resolve(import.meta.dirname, "../../..");
const oku = (yol: string) => readFileSync(path.join(kok, yol), "utf8");

const sql = oku("scripts/denetim/veritabani.sql");
const is = oku(".github/workflows/veritabani-denetimi.yml");

// Yorumlar çıkarılınca kalan komutlar.
const komutlar = sql
  .split("\n")
  .filter(s => !s.trim().startsWith("--"))
  .join("\n")
  .toLowerCase();

describe("veritabanı denetimi yalnız okur", () => {
  it("sorgu salt okunur işlemde koşar ve geri alınır", () => {
    expect(komutlar).toMatch(/begin transaction read only;/);
    expect(komutlar.trim().endsWith("rollback;")).toBe(true);
  });

  it("sorguda yazan ya da yapı değiştiren komut yok", () => {
    for (const yasak of [
      /\binsert\s+into\b/,
      /\bupdate\s+\w+\s+set\b/,
      /\bdelete\s+from\b/,
      /\btruncate\b/,
      /\b(create|alter|drop|grant|revoke)\s/,
      /\bcopy\b/,
    ]) {
      expect(komutlar).not.toMatch(yasak);
    }
  });

  it("iş, bağlantıyı da salt okunur açar", () => {
    const psqlSayisi = (is.match(/psql "\$DB_URL"/g) ?? []).length;
    const kilitSayisi = (
      is.match(/PGOPTIONS='-c default_transaction_read_only=on'/g) ?? []
    ).length;
    expect(psqlSayisi).toBeGreaterThan(0);
    expect(kilitSayisi).toBe(psqlSayisi);
  });

  it("canlının adresi ortak sunucuya gitmez: iş GitHub'ın makinesinde koşar", () => {
    expect(is).toMatch(/runs-on: ubuntu-latest/);
    expect(is).not.toMatch(/orbit-(genel|supabase)/);
    expect(is).not.toMatch(/contents:\s*write/);
  });
});
