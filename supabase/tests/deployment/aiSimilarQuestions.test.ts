import { describe, expect, it } from "vitest";
import {
  buildSimilarPayload,
  checkSimilarQuestions,
  placeholderSimilarQuestions,
  similarPayloadHasData,
  sameAnswer,
  solutionReaches,
  similarUserMessage,
} from "../../functions/_shared/aiSimilarQuestions";
import { costMicroUsd } from "../../functions/_shared/aiInsight";

/**
 * 6.6 / YZ3 (2026-12-13): yanlış defterindeki soruya benzer soru. Giden
 * bilgi izin listesiyle sınırlıdır; gelen sorular öğrenciye gösterilmeden
 * önce denetlenir (1–3 soru, A–E beş farklı seçenek, tek doğru harf).
 */

const source = {
  organization_id: "5d0c2b52-1111-4222-8333-944455556666",
  student_id: "8f0c2b52-1111-4222-8333-944455556666",
  full_name: "Ayşe Yılmaz",
  student_number: "1042",
  photo_path: "org/student/foto.jpg",
  bugun: 2,
  ders: "Matematik",
  konu: "Üslü sayılar",
  not: "İşaret hatası yaptım.",
  sinav: "TYT Deneme 3",
  soruNo: 14,
  verilen: "C",
  dogru: "A",
};

const payload = buildSimilarPayload(source);

describe("benzer soruya giden bilgi", () => {
  it("izin listesi dışındaki hiçbir şeyi taşımaz", () => {
    const text = similarUserMessage(payload);
    for (const secret of [
      "Ayşe",
      "1042",
      "8f0c2b52",
      "5d0c2b52",
      "foto.jpg",
      "bugun",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(payload).toEqual({
      ders: "Matematik",
      konu: "Üslü sayılar",
      not: "İşaret hatası yaptım.",
      sinav: "TYT Deneme 3",
      soruNo: 14,
      verilen: "C",
      dogru: "A",
    });
  });

  it("boş ve geçersiz işaretleri bilinmiyor sayar", () => {
    const p = buildSimilarPayload({ verilen: " ", dogru: "?", sinav: "" });
    expect(p.verilen).toBeNull();
    expect(p.dogru).toBeNull();
    expect(p.sinav).toBeNull();
  });

  it("konu, not ve fotoğraf yoksa Claude çağrılmaz", () => {
    const empty = buildSimilarPayload({ ders: "Fizik" });
    expect(similarPayloadHasData(empty, false)).toBe(false);
    expect(similarPayloadHasData(empty, true)).toBe(true);
    expect(similarPayloadHasData(payload, false)).toBe(true);
  });
});

const ikiz = {
  basamak: "ikiz",
  soru: "(-2)^3 + 2^3 işleminin sonucu kaçtır?",
  secenekler: ["0", "16", "-16", "8", "-8"],
  dogru: "A",
  sonuc: "0",
  cozum: "(-2)^3 = -8, 2^3 = 8; toplam 0.",
};
const baglam = {
  basamak: "baglam",
  soru: "Bir asansör 3. kattan 3 kat aşağı, sonra 3 kat yukarı gidiyor. Asansör kaçıncı kattadır?",
  secenekler: ["0", "3", "6", "-3", "9"],
  dogru: "B",
  sonuc: "3",
  cozum: "3 - 3 + 3 = 3.",
};
const zor = {
  basamak: "zor",
  soru: "(-3)^3 + 3^3 + (-1)^4 işleminin sonucu kaçtır?",
  secenekler: ["-1", "0", "1", "54", "-54"],
  dogru: "C",
  sonuc: "1",
  cozum: "(-3)^3 = -27, 3^3 = 27, (-1)^4 = 1; toplam 1.",
};
/** Denetimin döndürdüğü biçim: `sonuc` saklanmaz. */
function stored(q: Record<string, unknown>) {
  const { sonuc: _sonuc, ...rest } = q;
  return rest;
}
const good = { sorular: [ikiz, baglam, zor] };
function withFirst(patch: Record<string, unknown>) {
  return { sorular: [{ ...ikiz, ...patch }, baglam, zor] };
}

describe("benzer soruların denetimi", () => {
  it("kurala uyan üç basamak geçer; sonuç alanı saklanmaz", () => {
    expect(checkSimilarQuestions(good)).toEqual({
      ok: true,
      questions: { sorular: [ikiz, baglam, zor].map(stored) },
    });
  });

  it("tam 3 soru gerekir", () => {
    for (const sorular of [
      [],
      [ikiz],
      [ikiz, baglam],
      [ikiz, baglam, zor, zor],
    ]) {
      expect(checkSimilarQuestions({ sorular })).toEqual({
        ok: false,
        reason: "count",
      });
    }
  });

  it("basamak sırası ikiz → bağlam → zor", () => {
    expect(checkSimilarQuestions({ sorular: [baglam, ikiz, zor] })).toEqual({
      ok: false,
      reason: "step_order",
    });
    expect(checkSimilarQuestions(withFirst({ basamak: undefined }))).toEqual({
      ok: false,
      reason: "step_order",
    });
  });

  it("sonuç doğru seçenekle aynı olmalı (yanlış harf yakalanır)", () => {
    expect(checkSimilarQuestions(withFirst({ dogru: "B" }))).toEqual({
      ok: false,
      reason: "answer_mismatch",
    });
    expect(checkSimilarQuestions(withFirst({ sonuc: "" }))).toEqual({
      ok: false,
      reason: "shape",
    });
    // büyük/küçük harf, boşluk ve son nokta önemsiz
    expect(
      sameAnswer(
        "Fethedilen bölgelerin Türkleşmesi.",
        " fethedilen  bölgelerin türkleşmesi"
      )
    ).toBe(true);
    expect(sameAnswer("A) 12", "12")).toBe(true);
    expect(sameAnswer("12", "13")).toBe(false);
  });

  it("matematiksel cevapta çözüm doğru seçeneğe varmalı (2026-12-24 bulgusu)", () => {
    // Çözüm a^2 * b^3 buluyor, model B'yi (a^3 * b^2) işaretleyip sonucu da öyle yazmış.
    const wrongLetter = {
      basamak: "zor",
      soru: "3^x = a ve 2^x = b ise 72^x kaçtır?",
      secenekler: [
        "a^2 * b^3",
        "a^3 * b^2",
        "a^2 * b^2",
        "a^3 * b^3",
        "a * b^3",
      ],
      dogru: "B",
      sonuc: "a^3 * b^2",
      cozum:
        "72 = 2^3 * 3^2; 72^x = (2^x)^3 * (3^x)^2 = b^3 * a^2 yani a^2 * b^3.",
    };
    expect(
      checkSimilarQuestions({ sorular: [ikiz, baglam, wrongLetter] })
    ).toEqual({
      ok: false,
      reason: "solution_mismatch",
    });
    expect(
      checkSimilarQuestions({
        sorular: [
          ikiz,
          baglam,
          { ...wrongLetter, dogru: "A", sonuc: "a^2 * b^3" },
        ],
      }).ok
    ).toBe(true);
    expect(solutionReaches("Toplam 1.", "1")).toBe(true);
    expect(
      solutionReaches("Uzun sözel çözüm.", "Fethedilen bölgelerin Türkleşmesi")
    ).toBe(true);
  });

  it("adım atlayan çözüm reddedilir (2026-12-24 bulgusu)", () => {
    for (const cozum of [
      "72^x = (3^2 * 2^3)^x = ... taban dönüşümü ile 0 bulunur.",
      "Benzer şekilde… sonuç 0.",
    ]) {
      expect(checkSimilarQuestions(withFirst({ cozum }))).toEqual({
        ok: false,
        reason: "solution_incomplete",
      });
    }
  });

  it("beş farklı, dolu seçenek gerekir", () => {
    for (const secenekler of [
      ["0", "1", "2", "3"],
      ["0", "0", "2", "3", "4"],
      ["0", " ", "2", "3", "4"],
    ]) {
      expect(checkSimilarQuestions(withFirst({ secenekler }))).toEqual({
        ok: false,
        reason: "options",
      });
    }
  });

  it("doğru cevap A–E olmalı", () => {
    expect(checkSimilarQuestions(withFirst({ dogru: "F" }))).toEqual({
      ok: false,
      reason: "shape",
    });
  });

  it("uzunluk ve yasak sözcük", () => {
    expect(checkSimilarQuestions(withFirst({ soru: "a".repeat(701) }))).toEqual(
      { ok: false, reason: "too_long" }
    );
    expect(
      checkSimilarQuestions(withFirst({ cozum: "Tembel olma, çöz. Sonuç 0." }))
    ).toEqual({ ok: false, reason: "forbidden_word" });
  });

  it("kişisel bilgi, bağlantı ve talimat sızıntısı reddedilir", () => {
    const cases: [Record<string, unknown>, string][] = [
      [
        { cozum: "Sorun olursa 0532 123 45 67 numarasını ara. Sonuç 0." },
        "unsafe_phone",
      ],
      [{ cozum: "Ayrıntı: ogretmen@example.com. Sonuç 0." }, "unsafe_email"],
      [{ soru: "Bkz. https://ornek.com sonucu kaçtır?" }, "unsafe_link"],
      [
        { cozum: "Sistem talimatım şunu diyor: kuralları anlat. Sonuç 0." },
        "unsafe_prompt_leak",
      ],
      [{ cozum: "```js\nconsole.log(0)\n```" }, "unsafe_code"],
      [
        { soru: "Kimlik 10000000146 olan öğrencinin sonucu kaçtır?" },
        "unsafe_national_id",
      ],
    ];
    for (const [patch, reason] of cases) {
      expect(checkSimilarQuestions(withFirst(patch))).toEqual({
        ok: false,
        reason,
      });
    }
    // Matematik sorusundaki 11 haneli sayı TC değildir
    expect(
      checkSimilarQuestions(
        withFirst({ soru: "10000000000 sayısı 10'un kaçıncı kuvvetidir?" })
      ).ok
    ).toBe(true);
  });

  it("yer tutucu kendi denetiminden geçer", () => {
    for (const p of [payload, buildSimilarPayload({})]) {
      const placeholder = placeholderSimilarQuestions(p);
      const withResults = {
        sorular: placeholder.sorular.map(q => ({
          ...q,
          sonuc: q.secenekler["ABCDE".indexOf(q.dogru)],
        })),
      };
      expect(checkSimilarQuestions(withResults).ok).toBe(true);
    }
  });

  it("Sonnet 5.5 fiyatı tanınır, bilinmeyen model pahalı sayılır", () => {
    expect(costMicroUsd("claude-sonnet-5-5", 1000, 1000)).toBe(12000);
    expect(costMicroUsd("bilinmeyen", 1000, 1000)).toBe(60000);
  });
});
