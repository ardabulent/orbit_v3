import { describe, expect, it } from "vitest";
// @ts-expect-error — düz JS modülü, tür bildirimi yok.
import * as harita from "../../../scripts/hata-coz/kaynakHaritasi.mjs";

/**
 * Kod izi çözücüsünün kaynak haritası okuyucusu (A3c-3, 2026-12-05).
 * Betiğin kendisi Docker'da derleme yapar; uçtan uca 2026-12-05'te canlı
 * sürüm 4eab9cb ile denendi (PR açıklaması). Burada yalnız çözücü.
 */

const { vlqCoz, haritayiAc, konumuCoz, izdekiKonumlar } = harita as {
  vlqCoz: (s: string) => number[];
  haritayiAc: (h: unknown) => unknown;
  konumuCoz: (
    h: unknown,
    a: unknown,
    satir: number,
    sutun: number
  ) => {
    kaynak: string;
    satir: number;
    sutun: number;
    ad: string | null;
  } | null;
  izdekiKonumlar: (
    iz: string
  ) => { dosya: string; satir: number; sutun: number }[];
};

describe("kaynak haritası çözücüsü", () => {
  it("VLQ sayılarını çözer (spesifikasyon örnekleri)", () => {
    expect(vlqCoz("AAAA")).toEqual([0, 0, 0, 0]);
    expect(vlqCoz("D")).toEqual([-1]);
    expect(vlqCoz("gB")).toEqual([16]);
    expect(vlqCoz("2H")).toEqual([123]);
  });

  it("derlenmiş konumu asıl dosyaya çevirir", () => {
    // Satır 1: sütun 0 → a.ts 1:1; sütun 10 → b.ts 5:3 "kaydet".
    const h = {
      version: 3,
      sources: ["../src/a.ts", "../src/b.ts"],
      names: ["kaydet"],
      mappings: "AAAA,UCIEA",
    };
    const acik = haritayiAc(h);
    expect(konumuCoz(h, acik, 1, 5)).toEqual({
      kaynak: "../src/a.ts",
      satir: 1,
      sutun: 1,
      ad: null,
    });
    expect(konumuCoz(h, acik, 1, 12)).toEqual({
      kaynak: "../src/b.ts",
      satir: 5,
      sutun: 3,
      ad: "kaydet",
    });
    expect(konumuCoz(h, acik, 7, 1)).toBeNull();
  });

  it("kod izindeki paket konumlarını bulur", () => {
    expect(
      izdekiKonumlar(
        "Error: x\n    at f (https://site/assets/index-BpbdrdGm.js:14:71963)\n    at g (https://site/assets/chunk-a1.js:2:5)"
      )
    ).toEqual([
      { dosya: "index-BpbdrdGm.js", satir: 14, sutun: 71963 },
      { dosya: "chunk-a1.js", satir: 2, sutun: 5 },
    ]);
  });
});
