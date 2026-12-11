import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assuranceLevelOf } from "../../functions/_shared/assurance";

/**
 * C2a (2026-12-11): Edge istek kapısı çağıranın güvence seviyesini jetondan
 * okur. Okunamayan jeton `aal2` sayılmamalı — kilitli tarafta kalınır.
 */

function jeton(claims: Record<string, unknown>): string {
  const parca = (nesne: unknown) =>
    Buffer.from(JSON.stringify(nesne)).toString("base64url");
  return `${parca({ alg: "HS256", typ: "JWT" })}.${parca(claims)}.imza`;
}

describe("assuranceLevelOf", () => {
  it("reads aal2 from a bearer header", () => {
    expect(assuranceLevelOf(`Bearer ${jeton({ aal: "aal2" })}`)).toBe("aal2");
  });

  it("reads aal1", () => {
    expect(assuranceLevelOf(jeton({ aal: "aal1" }))).toBe("aal1");
  });

  it("returns null for a token without aal or a broken token", () => {
    expect(assuranceLevelOf(jeton({ sub: "x" }))).toBeNull();
    expect(assuranceLevelOf("Bearer bozuk")).toBeNull();
    expect(assuranceLevelOf("Bearer a.%%%.c")).toBeNull();
  });
});

describe("every guarded function passes the caller's token to the gate", () => {
  const kok = path.resolve(import.meta.dirname, "..", "..", "functions");
  const dosyalar = readdirSync(kok)
    .filter(ad => !ad.startsWith("_") && !ad.startsWith("."))
    .filter(ad => existsSync(path.join(kok, ad, "index.ts")))
    .map(ad => path.join(kok, ad, "index.ts"))
    .filter(dosya =>
      readFileSync(dosya, "utf8").includes("beginFunctionCall(")
    );

  it("finds the guarded functions", () => {
    expect(dosyalar.length).toBeGreaterThanOrEqual(12);
  });

  it.each(dosyalar)("%s", dosya => {
    const kaynak = readFileSync(dosya, "utf8");
    const cagri = kaynak.slice(kaynak.indexOf("await beginFunctionCall("));
    const kapanis = cagri.slice(0, cagri.indexOf(");"));
    expect(kapanis).toMatch(/\bauthorization\s*$/);
  });
});
