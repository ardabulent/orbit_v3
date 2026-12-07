import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Demo açılışı (2026-12-07): derleme `index.html`'e Supabase kökenine
 * `preconnect` ekler; ilk istek (giriş) bağlantı kurulumunu beklemesin.
 * Etiket `crossorigin` taşımalı (supabase-js istekleri kimlik bilgisiz CORS),
 * yoksa tarayıcı önden açılan bağlantıyı kullanmaz. Demo kipinde (Supabase
 * yok) eklenmez.
 */
const kok = path.resolve(import.meta.dirname, "../../..");
const ayar = readFileSync(path.join(kok, "vite.config.ts"), "utf-8");

describe("Supabase'e önden bağlantı", () => {
  it("eklenti tanımlı, crossorigin'li ve yalnız kökeni kullanır", () => {
    expect(ayar).toContain('rel: "preconnect"');
    expect(ayar).toContain('crossorigin: ""');
    expect(ayar).toContain("new URL(supabaseUrl).origin");
  });

  it("derlemeye bağlı, demo kipinde adres verilmez", () => {
    expect(ayar).toContain(
      "supabaseOndenBaglanti(flavor.demoMode ? undefined : supabaseUrl)"
    );
  });
});
