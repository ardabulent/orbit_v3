import { describe, expect, it } from "vitest";
import {
  buildSimilarPayload,
  checkSimilarQuestions,
  placeholderSimilarQuestions,
  similarPayloadHasData,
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

const good = {
  sorular: [
    {
      soru: "(-2)^3 + 2^3 işleminin sonucu kaçtır?",
      secenekler: ["0", "16", "-16", "8", "-8"],
      dogru: "A",
      cozum: "(-2)^3 = -8, 2^3 = 8; toplam 0.",
    },
  ],
};

describe("benzer soruların denetimi", () => {
  it("kurala uyan sorular geçer", () => {
    expect(checkSimilarQuestions(good)).toEqual({ ok: true, questions: good });
  });

  it("en çok 3 soru, en az 1", () => {
    const four = { sorular: Array(4).fill(good.sorular[0]) };
    expect(checkSimilarQuestions(four)).toEqual({
      ok: false,
      reason: "too_many",
    });
    expect(checkSimilarQuestions({ sorular: [] })).toEqual({
      ok: false,
      reason: "too_many",
    });
  });

  it("beş farklı, dolu seçenek gerekir", () => {
    const four = {
      sorular: [{ ...good.sorular[0], secenekler: ["0", "1", "2", "3"] }],
    };
    const same = {
      sorular: [{ ...good.sorular[0], secenekler: ["0", "0", "2", "3", "4"] }],
    };
    const blank = {
      sorular: [{ ...good.sorular[0], secenekler: ["0", " ", "2", "3", "4"] }],
    };
    for (const bad of [four, same, blank]) {
      expect(checkSimilarQuestions(bad)).toEqual({
        ok: false,
        reason: "options",
      });
    }
  });

  it("doğru cevap A–E olmalı", () => {
    const bad = { sorular: [{ ...good.sorular[0], dogru: "F" }] };
    expect(checkSimilarQuestions(bad)).toEqual({ ok: false, reason: "shape" });
  });

  it("uzunluk ve yasak sözcük", () => {
    expect(
      checkSimilarQuestions({
        sorular: [{ ...good.sorular[0], soru: "a".repeat(701) }],
      })
    ).toEqual({ ok: false, reason: "too_long" });
    expect(
      checkSimilarQuestions({
        sorular: [{ ...good.sorular[0], cozum: "Tembel olma, çöz." }],
      })
    ).toEqual({ ok: false, reason: "forbidden_word" });
  });

  it("yer tutucu kendi denetiminden geçer", () => {
    for (const p of [payload, buildSimilarPayload({})]) {
      expect(checkSimilarQuestions(placeholderSimilarQuestions(p)).ok).toBe(
        true
      );
    }
  });

  it("Sonnet 5.5 fiyatı tanınır, bilinmeyen model pahalı sayılır", () => {
    expect(costMicroUsd("claude-sonnet-5-5", 1000, 1000)).toBe(12000);
    expect(costMicroUsd("bilinmeyen", 1000, 1000)).toBe(60000);
  });
});
