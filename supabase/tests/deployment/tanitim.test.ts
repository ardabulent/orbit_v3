import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tanıtım tek sayfası (GH7, 2026-12-07): ayrı `orbit-tanitim` Worker'ı,
 * düz HTML, dış kaynak yok; "Demoya giriş" kapılı demo sitesine gider.
 */
const kok = path.resolve(import.meta.dirname, "../../..");
const oku = (dosya: string) => readFileSync(path.join(kok, dosya), "utf-8");

describe("tanıtım sayfası (orbit-tanitim)", () => {
  const ayar = JSON.parse(oku("wrangler.tanitim.json")) as {
    name?: string;
    main?: string;
    preview_urls?: boolean;
    assets?: { directory?: string };
  };
  const sayfa = oku("tanitim/index.html");
  // İki sayfa (2026-12-07): ana sayfa ve Özellikler; ikisi de aynı kurallara uyar.
  const sayfalar = ["tanitim/index.html", "tanitim/ozellikler.html"].map(
    dosya => [dosya, oku(dosya)] as const
  );

  it("ayrı Worker, yalnız statik dosya, önizleme kapalı", () => {
    expect(ayar.name).toBe("orbit-tanitim");
    expect(ayar.main).toBeUndefined();
    expect(ayar.assets?.directory).toBe("./tanitim");
    expect(ayar.preview_urls).toBe(false);
  });

  it.each(sayfalar)(
    "%s: dış kaynak, satır içi betik/stil ve form yok (veri toplamaz)",
    (_dosya, sayfa) => {
      // Yalnız kendi dosyalarımız: /site.js ve /site.css (CSP 'self').
      const betikler = sayfa.match(/<script[^>]*>/gi) ?? [];
      expect(betikler).toEqual(['<script src="/site.js" defer>']);
      expect(sayfa).not.toMatch(/style="/i);
      expect(sayfa).not.toMatch(/<style/i);
      expect(sayfa).not.toMatch(/<form/i);
      expect(sayfa).not.toMatch(
        /(src|href)="https?:\/\/(?!demo\.orbitk12\.com)/
      );
    }
  );

  it("'Demoya giriş' demo sitesine gider", () => {
    expect(sayfa).toContain('href="https://demo.orbitk12.com/"');
  });

  it.each(sayfalar)(
    "%s: her görsel depoda var; boyutu yazılı (sayfa kaymasın)",
    (_dosya, sayfa) => {
      const gorseller = sayfa.match(/<img\b[^>]*>/gi) ?? [];
      expect(gorseller.length).toBeGreaterThan(5);
      for (const etiket of gorseller) {
        const kaynak = /src="([^"]+)"/.exec(etiket)?.[1] ?? "";
        expect(kaynak.startsWith("/"), etiket).toBe(true);
        expect(existsSync(path.join(kok, "tanitim", kaynak)), kaynak).toBe(
          true
        );
        expect(etiket).toMatch(/width="\d+"/);
        expect(etiket).toMatch(/height="\d+"/);
      }
    }
  );

  it("ekran çekme betiği yalnız yerel adreslerde çalışır", () => {
    // Servis anahtarı canlıya gitmesin: yerel değilse betik durur.
    const betik = oku("scripts/tanitim-ekranlari.mjs");
    expect(betik).toMatch(
      /if \(!yerelMi\(UYGULAMA\) \|\| !yerelMi\(SUPABASE\)\)/
    );
    expect(betik).toContain('host === "127.0.0.1"');
    expect(betik).not.toMatch(/supabase\.co/);
  });

  it("güvenlik başlıkları: çerçeve ve dış kaynak kapalı", () => {
    const basliklar = oku("tanitim/_headers");
    expect(basliklar).toContain("frame-ancestors 'none'");
    expect(basliklar).toContain("default-src 'none'");
    expect(basliklar).toContain("script-src 'self'");
    expect(basliklar).not.toContain("unsafe-inline");
  });
});

describe("Cloudflare yayınının denetimi (2026-12-07)", () => {
  const ci = oku(".github/workflows/ci.yml");
  const yayin = oku(".github/workflows/yayin-denetimi.yml");

  it("PR'da üç Worker kuru provadan geçer; demo da derlenir", () => {
    for (const ayar of [
      "wrangler.json",
      "wrangler.demo.json",
      "wrangler.tanitim.json",
    ]) {
      expect(ci).toContain(`deploy --dry-run --config ${ayar}`);
    }
    expect(ci).toContain('ORBIT_DEMO_SITE: "1"');
  });

  it("canlı paketin sızıntı denetimi demo derlemesinden önce koşar", () => {
    expect(ci.indexOf("check-demo-leak.mjs dist")).toBeLessThan(
      ci.indexOf("Demo sürümü derlemesi")
    );
  });

  it("yayın denetimi yalnız main ve canli'ya push'ta koşar, zamanlanmış değildir, yazma izni yoktur", () => {
    // C6a (2026-12-12): canli yayın dalı eklendi.
    expect(yayin).toMatch(
      /push:\s*\n(?:\s*#.*\n)*\s*branches: \[main, canli\]/
    );
    expect(yayin).not.toMatch(/schedule:/);
    expect(yayin).not.toMatch(/contents:\s*write/);
  });
});
