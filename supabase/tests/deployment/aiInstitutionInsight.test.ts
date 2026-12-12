import { describe, expect, it } from "vitest";
import {
  buildInstitutionPayload,
  checkInstitutionInsight,
  institutionPayloadHasData,
  institutionUserMessage,
  placeholderInstitutionInsight,
} from "../../functions/_shared/aiInstitutionInsight";

/**
 * 6.6 / YZ2 (2026-12-13): kurum analizine giden yük adsızdır ve gelen analiz
 * yöneticiye gösterilmeden önce denetlenir. Kurum sahibi: akademik + devam
 * gider, ödeme gitmez, sınıf adı gider, öğrenci adı gitmez.
 */

const facts = {
  siniflar: [
    {
      ad: "12-A Sayısal",
      ogrenci: 6,
      devamYuzde: 60,
      odevYuzde: null,
      denemeOrtalamaNet: 48.6,
      // Fonksiyon döndürmez; dönse bile yüke girmemeli.
      class_id: "6b7c1d2e-1111-4222-8333-944455556666",
      ogretmen: "Murat Şahin",
    },
    {
      ad: "11-B Eşit Ağırlık",
      ogrenci: 3,
      devamYuzde: 92,
      odevYuzde: 75,
      denemeOrtalamaNet: 60.8,
    },
    { ad: "Boş sınıf", ogrenci: 0, devamYuzde: null, odevYuzde: null },
  ],
  haftalar: [
    { hafta: "2026-11-30", devamYuzde: null, odevYuzde: null },
    { hafta: "2026-12-07", devamYuzde: 60, odevYuzde: 75 },
  ],
  denemeler: [
    {
      ad: "Kurum Geneli Deneme",
      tarih: "2026-11-28",
      ortalamaNet: 52.7,
      katilim: 8,
    },
    { ad: "TYT Deneme 1", tarih: "2026-12-05", ortalamaNet: 49.4, katilim: 5 },
  ],
  dikkat: {
    ogrenci: 9,
    devamDusuk: 2,
    odevDusuk: 1,
    ogrenciler: ["Ayşe Yılmaz", "Ece Kaya"],
  },
  konular: [
    { ders: "Türkçe", konu: "Dil Bilgisi", soru: 50, dogruYuzde: 16 },
    { ders: "Türkçe", konu: "Paragraf", soru: 50, dogruYuzde: 84 },
  ],
  odeme: { gecikmisTaksit: 4, tutar: 12500 },
};

const payload = buildInstitutionPayload(facts);

describe("kurum analizine giden yük", () => {
  it("izin listesi dışındaki hiçbir şeyi taşımaz", () => {
    const text = institutionUserMessage(payload);
    for (const secret of [
      "Murat",
      "Ayşe",
      "Ece",
      "6b7c1d2e",
      "class_id",
      "odeme",
      "12500",
      "gecikmisTaksit",
    ]) {
      expect(text).not.toContain(secret);
    }
  });

  it("sınıf adlarını taşır, öğrencisi olmayan sınıfı atar", () => {
    expect(payload.siniflar.map(row => row.ad)).toEqual([
      "12-A Sayısal",
      "11-B Eşit Ağırlık",
    ]);
  });

  it("dikkat listesinden yalnız sayı ve eşik taşır", () => {
    expect(payload.dikkat).toEqual({
      ogrenci: 9,
      devamDusuk: 2,
      odevDusuk: 1,
      devamEsikYuzde: 80,
      odevEsikYuzde: 60,
    });
  });

  it("veri yoksa Claude çağrılmaz", () => {
    expect(institutionPayloadHasData(payload)).toBe(true);
    expect(institutionPayloadHasData(buildInstitutionPayload({}))).toBe(false);
    expect(institutionPayloadHasData(buildInstitutionPayload(null))).toBe(
      false
    );
  });
});

const good = {
  ozet: "Son deneme (TYT Deneme 1) kurum ortalaması 49,4 net; 12-A Sayısal sınıfında devam %60.",
  gucluYanlar: ["11-B Eşit Ağırlık sınıfında devam %92."],
  oncelikler: [
    { baslik: "Dil Bilgisi (Türkçe)", neden: "Doğru oranı %16." },
    { baslik: "Devam", neden: "2 öğrencinin devamı %80'in altında." },
  ],
  oneriler: ["Dil Bilgisi için haftada 2 tekrar dersi planlayın."],
};

describe("kurum analizinin denetimi", () => {
  it("kurala uyan analiz geçer", () => {
    expect(checkInstitutionInsight(good, payload)).toEqual({
      ok: true,
      insight: good,
    });
  });

  it("uydurma sayı reddedilir", () => {
    const bad = { ...good, ozet: "Devam %45'e düştü." };
    expect(checkInstitutionInsight(bad, payload)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("önerilerde küçük tam sayılar serbest, büyükler değil", () => {
    expect(
      checkInstitutionInsight(
        { ...good, oneriler: ["Ayda 350 soru çözdürün."] },
        payload
      )
    ).toEqual({ ok: false, reason: "unknown_number" });
  });

  it("yargı sözcüğü reddedilir", () => {
    const bad = {
      ...good,
      gucluYanlar: ["12-A Sayısal sınıfı başarısız görünüyor."],
    };
    expect(checkInstitutionInsight(bad, payload)).toEqual({
      ok: false,
      reason: "forbidden_word",
    });
  });

  it("biçim ve sınırlar", () => {
    expect(checkInstitutionInsight(null, payload)).toEqual({
      ok: false,
      reason: "shape",
    });
    expect(checkInstitutionInsight({ ...good, oneriler: [] }, payload)).toEqual(
      { ok: false, reason: "too_many" }
    );
    expect(
      checkInstitutionInsight({ ...good, ozet: "a".repeat(501) }, payload)
    ).toEqual({ ok: false, reason: "too_long" });
  });

  it("yer tutucu kendi denetiminden geçer", () => {
    for (const p of [payload, buildInstitutionPayload({})]) {
      const result = checkInstitutionInsight(
        placeholderInstitutionInsight(p),
        p
      );
      expect(result.ok).toBe(true);
    }
  });
});
