import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEMO_SUPABASE_REF,
  LIVE_SUPABASE_REF,
} from "../../../client/src/auth/deploymentEnvironment";
import {
  ASSET_CACHE_CONTROL,
  HSTS_HEADER,
  SECURITY_HEADERS,
  SPA_ROUTES,
  VERSION_FILE,
  contentSecurityPolicy,
  renderHeadersFile,
  renderRedirectsFile,
  renderVersionFile,
} from "../../../client/src/lib/hostingConfig";
import { extractCspFromVercelConfig } from "../../../client/src/lib/cspConnectSrc";

/**
 * Barındırma ayarının tek kaynağı (C1b, 2026-12-05).
 *
 * Geçiş süresince iki barındırma yan yana çalışır: Vercel `vercel.json`'ı,
 * Cloudflare derlemenin ürettiği `_headers`/`_redirects`'i okur. İkisi
 * ayrışırsa adresine göre farklı güvenlik başlığı alan bir site olur ve fark
 * ancak geçişte görülür. Bu dosya ikisini tek kaynağa bağlar.
 */

const depoKoku = path.resolve(import.meta.dirname, "..", "..", "..");
const oku = (ad: string) => readFileSync(path.join(depoKoku, ad), "utf8");

type VercelKurali = {
  source?: string;
  has?: unknown[];
  missing?: unknown[];
  headers?: { key?: string; value?: string }[];
};
const vercel = JSON.parse(oku("vercel.json")) as {
  headers?: VercelKurali[];
  rewrites?: { source?: string; destination?: string }[];
};

describe("vercel.json ↔ hostingConfig (geçiş süresince ikiz)", () => {
  it("canlı ve demo CSP'si tek kaynaktakiyle birebir aynı", () => {
    expect(extractCspFromVercelConfig(vercel, "live")).toBe(
      contentSecurityPolicy("live")
    );
    expect(extractCspFromVercelConfig(vercel, "demo")).toBe(
      contentSecurityPolicy("demo")
    );
  });

  it("ortak güvenlik başlıkları aynı", () => {
    const ortak = (vercel.headers ?? []).find(
      k => k.source === "/(.*)" && !k.has && !k.missing
    );
    const vercelBasliklari = (ortak?.headers ?? []).map(b => [b.key, b.value]);
    expect(vercelBasliklari).toEqual(SECURITY_HEADERS.map(b => [...b]));
  });

  it("paket dosyalarının önbellek başlığı aynı", () => {
    const varliklar = (vercel.headers ?? []).find(
      k => k.source === "/assets/(.*)"
    );
    expect(varliklar?.headers).toEqual([
      { key: "Cache-Control", value: ASSET_CACHE_CONTROL },
    ]);
  });

  it("bilinen yollar aynı", () => {
    expect(vercel.rewrites).toEqual([
      {
        source: `/(${SPA_ROUTES.join("|")})`,
        destination: "/index.html",
      },
    ]);
  });
});

describe("Cloudflare _headers", () => {
  it("canlı yalnız canlı, demo yalnız demo veritabanına izin verir", () => {
    const canli = renderHeadersFile("live");
    const demo = renderHeadersFile("demo");
    expect(canli).toContain(`https://${LIVE_SUPABASE_REF}.supabase.co`);
    expect(canli).not.toContain(DEMO_SUPABASE_REF);
    expect(demo).toContain(`wss://${DEMO_SUPABASE_REF}.supabase.co`);
    expect(demo).not.toContain(LIVE_SUPABASE_REF);
  });

  it("her yanıta bütün güvenlik başlıkları ve HSTS gider", () => {
    const metin = renderHeadersFile("live");
    const herYanit = metin.split("\n\n")[0];
    expect(herYanit).toContain("\n/*\n");
    for (const [ad, deger] of [...SECURITY_HEADERS, HSTS_HEADER]) {
      expect(herYanit).toContain(`  ${ad}: ${deger}\n`);
    }
    expect(herYanit).toContain(
      `  Content-Security-Policy: ${contentSecurityPolicy("live")}`
    );
    expect(metin).toContain(
      `/assets/*\n  Cache-Control: ${ASSET_CACHE_CONTROL}\n`
    );
  });

  it("Cloudflare sınırının içinde: satır başına en çok 2.000 karakter", () => {
    // https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
    for (const satir of renderHeadersFile("demo").split("\n")) {
      expect(satir.length).toBeLessThanOrEqual(2000);
    }
  });
});

describe("Cloudflare _redirects", () => {
  it("her bilinen yol için bir kural, hedef `/` ve 200", () => {
    const kurallar = renderRedirectsFile()
      .split("\n")
      .filter(s => s && !s.startsWith("#"));
    expect(kurallar).toEqual(SPA_ROUTES.map(yol => `/${yol} / 200`));
  });

  it("🔴 hedef /index.html değil: Cloudflare onu ana sayfaya yönlendirir", () => {
    // 2026-12-05 yerel ölçüm: hedef `/index.html` iken `/sifre-belirle`
    // 307 ile `/`'a gidiyordu; şifre sıfırlama bağlantısı kırılırdı.
    expect(renderRedirectsFile()).not.toContain("/index.html");
  });
});

describe("wrangler.json", () => {
  const ayar = JSON.parse(oku("wrangler.json")) as {
    name?: string;
    preview_urls?: boolean;
    assets?: { directory?: string; not_found_handling?: string };
  };

  it("derlemenin çıktısını sunar ve olmayan sayfaya gerçek 404 verir (#146)", () => {
    expect(ayar.assets?.directory).toBe("./dist");
    // "single-page-application" her yolu uygulamaya gönderir: #146'nın
    // kapattığı kalıp. Bilinen yollar `_redirects` ile açılır.
    expect(ayar.assets?.not_found_handling).toBe("none");
  });

  it("ad paneldeki Worker'la aynı: orbit-v3", () => {
    // Cloudflare derlemesi `wrangler.json`'daki adla yayınlar; paneldeki
    // Worker adından farklıysa uyarır (2026-12-05 ilk derleme). Panel adı
    // `PLATFORM_SETTINGS.md` §3.11'de.
    expect(ayar.name).toBe("orbit-v3");
  });

  it("PR önizlemeleri kapalı (kurum sahibi kararı, 2026-12-05)", () => {
    expect(ayar.preview_urls).toBe(false);
  });

  it("çıktı klasörü vite.config.ts ile aynı", () => {
    expect(oku("vite.config.ts")).toContain(
      'outDir: path.resolve(import.meta.dirname, "dist")'
    );
  });
});

describe("wrangler.demo.json (demo Worker, C1b 4. adım)", () => {
  // Demo sitesi aynı depodan ikinci bir Worker'dır; panelde deploy komutu
  // `npx wrangler deploy --config wrangler.demo.json`. Canlıdan farkı yalnız
  // ad olmalı: CSP'yi derleme değişkeni `ORBIT_DEMO_SITE=1` seçer, bu dosya
  // değil. Biri öbürüne bir ayar eklenip unutulursa iki site ayrışır.
  const canli = JSON.parse(oku("wrangler.json")) as Record<string, unknown>;
  const demo = JSON.parse(oku("wrangler.demo.json")) as Record<string, unknown>;

  it("ad paneldeki demo Worker'la aynı: orbit-demo", () => {
    expect(demo.name).toBe("orbit-demo");
  });

  it("addan ve demo kapısından başka her ayar canlıyla birebir aynı", () => {
    // GH7 (2026-12-07): demo sitesinin önünde kapı Worker'ı çalışır
    // (`cloudflare/demo-kapisi.ts`); fark yalnız `main`, `assets.binding` ve
    // `assets.run_worker_first`. Kalan her ayar canlıyla aynı kalmalı.
    const { name: _canliAdi, ...canliGeri } = canli;
    const {
      name: _demoAdi,
      main,
      assets: demoAssets,
      ...demoGeri
    } = demo as { assets: Record<string, unknown> } & Record<string, unknown>;
    const { binding, run_worker_first, ...demoAssetsGeri } = demoAssets;
    expect(main).toBe("cloudflare/demo-kapisi.ts");
    expect(binding).toBe("ASSETS");
    // Kapı her istekte önce çalışmazsa dosyalar kapısız sunulur.
    expect(run_worker_first).toBe(true);
    expect({ ...demoGeri, assets: demoAssetsGeri }).toEqual(canliGeri);
  });

  it("canlıda kapı yok: canlı Worker'ın betiği yok", () => {
    expect(canli.main).toBeUndefined();
  });
});

describe("surum.json (yayındaki sürüm, sağlık kontrolü okur)", () => {
  it("tek satır JSON, yalnız sürüm", () => {
    expect(renderVersionFile("2e6aff8")).toBe('{"surum":"2e6aff8"}\n');
  });

  it("derleme her barındırmada üretir ve hata kayıtlarıyla aynı değeri yazar", () => {
    const vite = oku("vite.config.ts");
    expect(vite).toContain("surumDosyasi(surum)");
    expect(vite).toContain("__ORBIT_APP_VERSION__: JSON.stringify(surum)");
  });

  it("sağlık kontrolü aynı dosyayı canlı ve demo için okur", () => {
    const is = oku(".github/workflows/saglik-kontrolu.yml");
    expect(is).toContain(`/${VERSION_FILE}`);
    expect(is).toContain("https://orbit-v3.ardaabulent71.workers.dev");
    expect(is).toContain("https://orbit-demo.ardaabulent71.workers.dev");
    // Okuma için yazma izni gerekmez; iş yalnız okur.
    expect(is).not.toMatch(/contents:\s*write/);
  });
});
