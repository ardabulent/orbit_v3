import { readFileSync } from "node:fs";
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

  it("ayrı Worker, yalnız statik dosya, önizleme kapalı", () => {
    expect(ayar.name).toBe("orbit-tanitim");
    expect(ayar.main).toBeUndefined();
    expect(ayar.assets?.directory).toBe("./tanitim");
    expect(ayar.preview_urls).toBe(false);
  });

  it("dış kaynak, betik ve form yok (veri toplamaz)", () => {
    expect(sayfa).not.toMatch(/<script/i);
    expect(sayfa).not.toMatch(/<form/i);
    expect(sayfa).not.toMatch(
      /(src|href)="https?:\/\/(?!orbit-demo\.ardaabulent71\.workers\.dev)/
    );
  });

  it("'Demoya giriş' demo sitesine gider", () => {
    expect(sayfa).toContain(
      'href="https://orbit-demo.ardaabulent71.workers.dev/"'
    );
  });

  it("güvenlik başlıkları: çerçeve ve dış kaynak kapalı", () => {
    const basliklar = oku("tanitim/_headers");
    expect(basliklar).toContain("frame-ancestors 'none'");
    expect(basliklar).toContain("default-src 'none'");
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

  it("yayın denetimi yalnız main'e push'ta koşar, zamanlanmış değildir, yazma izni yoktur", () => {
    expect(yayin).toMatch(/push:\s*\n\s*branches: \[main\]/);
    expect(yayin).not.toMatch(/schedule:/);
    expect(yayin).not.toMatch(/contents:\s*write/);
  });
});
