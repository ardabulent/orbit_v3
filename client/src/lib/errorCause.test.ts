import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Supabase hatası Türkçe bir hatayla sarılırken asıl hata `cause`'a konur
 * (R1, 2026-12-04).
 *
 * Konmadığında tekrar kuralı (`queryRetry.ts`) hatanın zaman aşımı mı, RLS
 * reddi mi olduğunu göremiyordu: zaman aşımı yalnız bir kez denenip ekrana
 * düşüyor, yetki reddi ise boşuna tekrar ediliyordu. 2026-12-04'te 44
 * dosyada 202 yer düzeltildi; bu test yeni bir sebepsiz sarmayı yakalar.
 *
 * Kapsam kaba ama bilinçli: `if (error) { throw new Error(...) }` biçimi.
 * Hata değişkeni `error`, `err` ya da `…Error` adlı olanlar.
 */
const ROOT = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const WRAP =
  /if \((error|err|\w+Error)\) \{\s*throw new Error\(((?:[^;]|;(?!\s*\n))*?)\);/g;

describe("sarılan Supabase hatası asıl hatayı taşır (R1)", () => {
  it("`if (error) { throw new Error(…) }` her yerde `{ cause }` içerir", () => {
    const missing: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(WRAP)) {
        if (!match[2].includes("cause")) {
          const line = text.slice(0, match.index).split("\n").length;
          missing.push(`${relative(ROOT, file)}:${line}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
