import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  contentSecurityPolicy,
  PROVA_API_HOST,
  renderCaddyfile,
  SPA_ROUTES,
} from "../../../client/src/lib/hostingConfig.ts";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as hedef from "../../../scripts/yerel/hedef.mjs";

/**
 * H1 prova ortamı (2026-12-21) ortak sunucuda, başkasının projesiyle yan yana
 * koşar. `ops/ortak-sunucu-yonergesi.md`'nin kuralları teknik bir sınır değil,
 * yönergedir; bu dosya kurulum dosyasının onlara uyduğunu birleştirmeden önce
 * denetler. Dosya düz metin olarak okunur (YAML okuyucu bağımlılığı yok).
 */

const kok = path.resolve(import.meta.dirname, "../../..");
const compose = readFileSync(
  path.join(kok, "docker-compose.prova.yml"),
  "utf8"
);
const provaKlasoru = path.join(kok, "ops/prova");

/** `services:` altındaki her servisin metin bloğu. */
function servisler(): Map<string, string> {
  const bolum = compose.split(/^services:\s*$/m)[1].split(/^volumes:\s*$/m)[0];
  const sonuc = new Map<string, string>();
  let ad = "";
  for (const satir of bolum.split("\n")) {
    const baslik = satir.match(/^ {2}([a-z][a-z0-9-]*):\s*$/);
    if (baslik) {
      ad = baslik[1];
      sonuc.set(ad, "");
    } else if (ad) {
      sonuc.set(ad, `${sonuc.get(ad)}${satir}\n`);
    }
  }
  return sonuc;
}

function megabayt(deger: string): number {
  const [, sayi, birim] = deger.match(/^(\d+(?:\.\d+)?)([mg])$/) ?? [];
  if (!sayi) throw new Error(`bellek sınırı okunamadı: ${deger}`);
  return Number(sayi) * (birim === "g" ? 1024 : 1);
}

describe("prova ortamı ortak sunucu kurallarına uyuyor (H1)", () => {
  const hepsi = servisler();

  it("beklenen parçalar var", () => {
    expect([...hepsi.keys()].sort()).toEqual(
      [
        "auth",
        "db",
        "functions",
        "kapi",
        "kurulum",
        "mailpit",
        "realtime",
        "rest",
        "storage",
        "web",
      ].sort()
    );
  });

  it("hiçbir kapı dışarı açılmaz (alan adını Coolify'ın vekili verir; kural 3)", () => {
    expect(compose).not.toMatch(/^\s+ports:/m);
  });

  it("ayrıcalıklı kapsayıcı, sunucu ağı ve sunucu klasörü yok (kural 2)", () => {
    expect(compose).not.toMatch(/privileged/);
    expect(compose).not.toMatch(/network_mode/);
    expect(compose).not.toMatch(/docker\.sock/);
    for (const [ad, blok] of hepsi) {
      const baglar = [...blok.matchAll(/^ {6}- (\S+):/gm)].map(e => e[1]);
      for (const kaynak of baglar) {
        // Yalnız adlı Docker birimleri: "/..." ya da "./..." sunucu klasörüdür.
        expect(kaynak, `${ad}: ${kaynak}`).toMatch(/^[a-z][a-z0-9-]*$/);
      }
    }
  });

  it("her parçanın bellek ve işlemci sınırı var; toplam en fazla 6 GB (kural 4)", () => {
    let toplam = 0;
    for (const [ad, blok] of hepsi) {
      const bellek = blok.match(/^ {4}mem_limit: (\S+)$/m)?.[1];
      expect(bellek, `${ad} bellek sınırı`).toBeTruthy();
      expect(blok, `${ad} işlemci sınırı`).toMatch(/^ {4}cpus: \d/m);
      toplam += megabayt(bellek as string);
    }
    expect(toplam).toBeLessThanOrEqual(6 * 1024);
  });

  it("gizli değer depoda değil: hepsi Coolify'dan gelir", () => {
    // `$${X}` kapsayıcının kendi değişkenidir (compose kaçışı), dışarıdan gelmez.
    const degiskenler = [...compose.matchAll(/(?<!\$)\$\{([A-Z0-9_]+)/g)].map(
      e => e[1]
    );
    for (const ad of degiskenler) {
      expect(ad, ad).toMatch(
        /^(SERVICE_[A-Z0-9_]+|PROVA_(API_URL|SITE_URL|JWT_SECRET|ANON_KEY|SERVICE_KEY|KURTARMA|AI_PROVIDER|GEMINI_API_KEY|GEMINI_MODEL))$/
      );
    }
  });

  it("yapay zekâ provada yalnız Gemini ile, Claude anahtarı boş (2026-12-24)", () => {
    expect(compose).toMatch(/^ {6}ORBIT_ORTAM: prova$/m);
    expect(compose).toMatch(/^ {6}ANTHROPIC_API_KEY: ""$/m);
  });

  it("imaj sürümleri sabit (latest yok), Dockerfile'lar dahil", () => {
    const imajlar = [...compose.matchAll(/^ {4}image: (\S+)$/gm)].map(
      e => e[1]
    );
    const dockerfilelar = readdirSync(provaKlasoru, { recursive: true })
      .map(String)
      .filter(ad => ad.endsWith("Dockerfile"));
    expect(dockerfilelar.length).toBeGreaterThanOrEqual(6);
    for (const ad of dockerfilelar) {
      const metin = readFileSync(path.join(provaKlasoru, ad), "utf8");
      imajlar.push(...[...metin.matchAll(/^FROM (\S+)/gm)].map(e => e[1]));
    }
    for (const imaj of imajlar) {
      expect(imaj, imaj).toMatch(/:[\w.-]+$/);
      expect(imaj, imaj).not.toMatch(/:latest$/);
    }
  });

  it("sır klasörü ve ortam dosyaları derleme bağlamına girmez", () => {
    const disla = readFileSync(path.join(kok, ".dockerignore"), "utf8")
      .split("\n")
      .map(s => s.trim());
    for (const kalip of ["gizli", "**/.env", "**/.env.*", ".git", "*.asc"]) {
      expect(disla).toContain(kalip);
    }
  });

  it("e-posta dışarı çıkmaz, yapay zekâ kapalı", () => {
    expect(hepsi.get("auth")).toMatch(/GOTRUE_SMTP_HOST: mailpit/);
    expect(hepsi.get("functions")).toMatch(/SMTP_HOST: mailpit/);
    expect(hepsi.get("functions")).toMatch(/ANTHROPIC_API_KEY: ""/);
  });
});

describe("prova sitesi yalnız prova API'sine bağlanır", () => {
  it("CSP prova adresini içerir, canlı ve demo veritabanını içermez", () => {
    const csp = contentSecurityPolicy("prova");
    expect(csp).toContain(`https://${PROVA_API_HOST}`);
    expect(csp).toContain(`wss://${PROVA_API_HOST}`);
    expect(csp).not.toContain("supabase.co");
    expect(compose).toContain(`https://${PROVA_API_HOST}`);
  });

  it("Caddy ayarı aynı başlıkları ve bilinen yolları taşır", () => {
    const ayar = renderCaddyfile("prova");
    expect(ayar).toContain(contentSecurityPolicy("prova"));
    for (const yol of SPA_ROUTES) expect(ayar).toContain(`/${yol}`);
    expect(ayar).toMatch(/auto_https off/);
  });

  it("tohum provaya yalnız açık izinle ve yalnız iç ağ adıyla yazar", () => {
    const uygun = hedef.tohumHedefiUygunMu as (
      url: string,
      demo: boolean,
      prova?: boolean
    ) => boolean;
    expect(uygun("http://kapi:8000", false, true)).toBe(true);
    expect(uygun("http://kapi:8000", false, false)).toBe(false);
    expect(uygun("http://kapi:8000", true)).toBe(false);
    expect(uygun(`https://${PROVA_API_HOST}`, false, true)).toBe(false);
    expect(uygun("https://vlduktyygzfjpjdzuhxy.supabase.co", true, true)).toBe(
      false
    );
  });

  it("kurtarma kipi (T4) göçlerden sonra, örnek veriden önce çıkar", () => {
    const betik = readFileSync(
      path.join(provaKlasoru, "kurulum/kurulum.sh"),
      "utf8"
    );
    const kip = betik.indexOf('if [ "${PROVA_KURTARMA:-}" = "evet" ]');
    const goc = betik.indexOf("notify pgrst, 'reload schema'");
    const tohum = betik.indexOf("node scripts/yerel-tohum-coklu.mjs");
    expect(kip).toBeGreaterThan(goc);
    expect(kip).toBeLessThan(tohum);
    expect(betik.slice(kip, tohum)).toMatch(/exec sleep infinity/);
    expect(compose).toMatch(/PROVA_KURTARMA: \$\{PROVA_KURTARMA:-\}/);
  });
});
