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
