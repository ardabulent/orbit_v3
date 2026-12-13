import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `ops/README.md` otomatik sistemin haritasıdır (2026-12-13). Elle tutulan
 * liste kapıya bağlanmadıkça eskir (K-08): yeni bir iş tanımı ya da
 * `pg_cron` işi eklenip harita güncellenmezse bu test düşer.
 */

const kok = path.resolve(import.meta.dirname, "..", "..", "..");
const belge = readFileSync(path.join(kok, "ops", "README.md"), "utf8");

describe("ops/README.md otomatik işlerin hepsini sayar", () => {
  const isTanimlari = readdirSync(
    path.join(kok, ".github", "workflows")
  ).filter(d => d.endsWith(".yml"));

  it.each(isTanimlari)("iş tanımı %s belgede geçer", dosya => {
    expect(belge).toContain(`\`${dosya}\``);
  });

  const zamanlanmis = new Set<string>();
  const goclerKlasoru = path.join(kok, "supabase", "migrations");
  for (const dosya of readdirSync(goclerKlasoru)) {
    if (!dosya.endsWith(".sql")) continue;
    const metin = readFileSync(path.join(goclerKlasoru, dosya), "utf8");
    for (const e of metin.matchAll(/cron\.schedule\(\s*'([^']+)'/g)) {
      zamanlanmis.add(e[1]);
    }
  }

  it("göçlerde en az bir zamanlanmış iş bulunur (desen bozulmadı)", () => {
    expect(zamanlanmis.size).toBeGreaterThan(0);
  });

  it.each([...zamanlanmis].sort())("pg_cron işi %s belgede geçer", ad => {
    expect(belge).toContain(`\`${ad}\``);
  });
});
