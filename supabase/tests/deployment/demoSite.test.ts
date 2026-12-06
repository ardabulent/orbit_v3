import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEMO_SUPABASE_REF,
  LIVE_SUPABASE_REF,
} from "../../../client/src/auth/deploymentEnvironment";
import { DEMO_SITE_PASSWORD } from "../../../client/src/auth/demoSiteAccounts";
import {
  DEMO_SITE_HOST,
  checkCspSupabaseOriginsConsistent,
  extractCspFromVercelConfig,
} from "../../../client/src/lib/cspConnectSrc";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as hedef from "../../../scripts/yerel/hedef.mjs";

/**
 * Demo sitesinin parçaları arasındaki ikizlikler (A2, 2026-12-04).
 *
 * Demo sitesi dört yerde aynı değerlere dayanıyor: derleme kilidi
 * (`deploymentEnvironment.ts`), tohum kilidi (`scripts/yerel/hedef.mjs`),
 * gece sıfırlaması (`demo-sifirla.yml`) ve güvenlik başlığı (`vercel.json`).
 * Biri değişip öbürü kalırsa ya demo sessizce kırılır ya da bir kilit
 * yanlış projeyi korur. Bu dosya ayrışmayı birleştirmeden önce yakalar.
 */

const kok = path.resolve(import.meta.dirname, "../../..");
const oku = (yol: string) => readFileSync(path.join(kok, yol), "utf8");

const tohumHedefiUygunMu = hedef.tohumHedefiUygunMu as (
  apiUrl: string,
  demoIzni: boolean
) => boolean;

describe("demo sitesi ikizlikleri (A2)", () => {
  it("tohum kilidi derleme kilidiyle aynı projeleri tanıyor", () => {
    expect(hedef.CANLI_PROJE).toBe(LIVE_SUPABASE_REF);
    expect(hedef.DEMO_PROJE).toBe(DEMO_SUPABASE_REF);
  });

  it("tohum canlıya hiçbir durumda, demoya yalnız açık izinle yazar", () => {
    const canli = `https://${LIVE_SUPABASE_REF}.supabase.co`;
    const demo = `https://${DEMO_SUPABASE_REF}.supabase.co`;
    expect(tohumHedefiUygunMu(canli, true)).toBe(false);
    expect(tohumHedefiUygunMu(canli, false)).toBe(false);
    expect(tohumHedefiUygunMu(demo, false)).toBe(false);
    expect(tohumHedefiUygunMu(demo, true)).toBe(true);
    expect(tohumHedefiUygunMu("https://baska.supabase.co", true)).toBe(false);
    expect(tohumHedefiUygunMu("http://127.0.0.1:55321", false)).toBe(true);
  });

  it("gece sıfırlaması aynı projeleri, aynı kart şifresini kullanıyor", () => {
    const akis = oku(".github/workflows/demo-sifirla.yml");
    expect(akis).toContain(`DEMO_PROJE: ${DEMO_SUPABASE_REF}`);
    expect(akis).toContain(`CANLI_PROJE: ${LIVE_SUPABASE_REF}`);
    expect(akis).toContain(`ORBIT_YEREL_SIFRE: ${DEMO_SITE_PASSWORD}`);
    // 2026-12-06: demo veritabanı da `main`'i izler (ayrı `demo` dalı eskimişti).
    expect(akis).toContain("ref: main");
  });

  it("sıfırlama betiği demo işaretini aramadan hiçbir şey silmiyor", () => {
    const sql = oku("scripts/demo/sifirla.sql");
    const kilit = sql.indexOf("rolname = 'orbit_demo_isareti'");
    expect(kilit).toBeGreaterThan(-1);
    expect(sql.indexOf("truncate")).toBeGreaterThan(kilit);
    expect(sql.indexOf("delete from auth.users")).toBeGreaterThan(kilit);
    // Demo kilitleri (2026-12-05) işaretten sonra, hesaplar silinmeden önce
    // kalkar; yoksa hesap kilidi `delete from auth.users`'ı durdurur.
    const kilitKalkar = sql.indexOf("drop schema if exists orbit_demo cascade");
    expect(kilitKalkar).toBeGreaterThan(kilit);
    expect(sql.indexOf("delete from auth.users")).toBeGreaterThan(kilitKalkar);
  });

  it("demo kilitleri yalnız işaretli veritabanında kurulur ve kendini sınar", () => {
    const sql = oku("scripts/demo/kilitler.sql");
    const kilit = sql.indexOf("rolname = 'orbit_demo_isareti'");
    expect(kilit).toBeGreaterThan(-1);
    expect(sql.indexOf("create schema orbit_demo")).toBeGreaterThan(kilit);
    expect(sql).toContain("on auth.users");
    expect(sql).toContain("Demo kilidi tutmadı");
  });

  it("gece işinin sırası: dosyalar → sıfırla → tohum → kilitler → kartlar", () => {
    const akis = oku(".github/workflows/demo-sifirla.yml");
    const sira = [
      "name: Hedef demo projesi mi",
      "name: Yüklenen dosyaları sil",
      "name: Sıfırla",
      "name: Örnek veriyi kur",
      "name: Kilitleri kur",
      "name: Kart hesaplarını sına",
    ].map(adim => akis.indexOf(adim));
    expect(sira.every(yer => yer > -1)).toBe(true);
    expect([...sira].sort((a, b) => a - b)).toEqual(sira);
    // Dosya listesi de demo işaretine bağlı: işaret yoksa liste boş.
    expect(akis).toContain(
      "from storage.objects where exists (select 1 from pg_roles where rolname = 'orbit_demo_isareti')"
    );
  });

  it("güvenlik başlığı: canlı adres yalnız canlıya, demo adresi yalnız demoya", () => {
    const vercel = JSON.parse(oku("vercel.json"));
    const canliCsp = extractCspFromVercelConfig(vercel, "live")!;
    const demoCsp = extractCspFromVercelConfig(vercel, "demo")!;

    expect(checkCspSupabaseOriginsConsistent(canliCsp)).toBeNull();
    expect(checkCspSupabaseOriginsConsistent(demoCsp)).toBeNull();
    expect(canliCsp).toContain(`https://${LIVE_SUPABASE_REF}.supabase.co`);
    expect(canliCsp).not.toContain(DEMO_SUPABASE_REF);
    expect(demoCsp).toContain(`https://${DEMO_SUPABASE_REF}.supabase.co`);
    expect(demoCsp).not.toContain(LIVE_SUPABASE_REF);

    // Canlı CSP demo adresinde UYGULANMAZ (aksi hâlde iki başlık birlikte
    // uygulanır, demo hiçbir veritabanına bağlanamaz); geri kalan her adreste
    // uygulanır.
    type Kural = {
      has?: { type: string; value: string }[];
      missing?: { type: string; value: string }[];
      headers: { key: string }[];
    };
    const cspKurallari = (vercel.headers as Kural[]).filter(k =>
      k.headers.some(b => b.key === "Content-Security-Policy")
    );
    expect(cspKurallari).toHaveLength(2);
    const canliKural = cspKurallari.find(k => !k.has)!;
    expect(canliKural.missing).toEqual([
      { type: "host", value: DEMO_SITE_HOST },
    ]);
  });
});
