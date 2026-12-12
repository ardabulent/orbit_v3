import { describe, expect, it } from "vitest";
import {
  buildInsightPayload,
  checkInsight,
  costMicroUsd,
  insightUserMessage,
  payloadHasData,
  placeholderInsight,
} from "../../functions/_shared/aiInsight";

/**
 * 6.6 / YZ1 (2026-12-12): Claude'a giden yük adsızdır ve gelen analiz
 * öğrenciye gösterilmeden önce denetlenir. Kurum sahibi: "dışarıya ad, numara,
 * telefon, e-posta gitmez"; analizi öğrenci ve veli de görür.
 */

const STUDENT_ID = "8f0c2b52-1111-4222-8333-944455556666";

const facts = {
  window_start: "2026-11-16",
  student_id: STUDENT_ID,
  full_name: "Ayşe Yılmaz",
  student_number: "1042",
  phone: "05321234567",
  email: "ayse@example.com",
  nets: [
    {
      exam_id: "e1",
      name: "TYT Deneme 1",
      date: "2026-11-01",
      net: 52,
      average: 48.25,
      scope: "class",
    },
    {
      exam_id: "e2",
      name: "TYT Deneme 2",
      date: "2026-11-15",
      net: 47,
      average: null,
      scope: "class",
    },
    {
      exam_id: "e3",
      name: "TYT Deneme 3",
      date: "2026-11-29",
      net: 40.5,
      average: 48.9,
      scope: "branch",
    },
  ],
  attendance: { lessons: 12, present: 10, late: 1, absent: 1 },
  homework: { expected: 4, submitted: 4 },
  target_net: 60,
};

const topics = {
  topics: [
    {
      subject: "Türkçe",
      topic: "Dil Bilgisi",
      questions: 10,
      correct: 3,
      wrong: 6,
      blank: 1,
      exams: 2,
    },
    {
      subject: "Matematik",
      topic: "Problemler",
      questions: 20,
      correct: 16,
      wrong: 4,
      blank: 0,
      exams: 3,
    },
    {
      subject: "Fizik",
      topic: "Optik",
      questions: 3,
      correct: 0,
      wrong: 3,
      blank: 0,
      exams: 1,
    },
  ],
  exams_counted: 3,
  exams_without_map: 0,
};

describe("aiInsight — adsız yük", () => {
  const payload = buildInsightPayload(facts, topics);
  const text = insightUserMessage(payload);

  it("ad, numara, telefon, e-posta ve kimlik yüke girmez", () => {
    for (const secret of [
      "Ayşe",
      "Yılmaz",
      "1042",
      "05321234567",
      "ayse@example.com",
      STUDENT_ID,
      "e1",
      "class",
      "branch",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i);
  });

  it("izin verilen alanlar taşınır, az sorulu konu elenir", () => {
    expect(payload.denemeler.map(d => d.net)).toEqual([52, 47, 40.5]);
    expect(payload.denemeler[0].ortalama).toBe(48.3);
    expect(payload.konular.map(k => k.konu)).toEqual([
      "Dil Bilgisi",
      "Problemler",
    ]);
    expect(payload.konular[0].dogruYuzde).toBe(30);
    expect(payload.hedefNet).toBe(60);
    expect(payloadHasData(payload)).toBe(true);
  });

  it("boş veriyle Claude çağrılmaz", () => {
    expect(payloadHasData(buildInsightPayload(null, null))).toBe(false);
  });
});

describe("aiInsight — çıktı denetimi", () => {
  const payload = buildInsightPayload(facts, topics);
  const good = {
    ozet: "Son deneme neti 40,5; sınıf ortalaması 48,9. Matematikte Problemler güçlü.",
    gucluYanlar: [
      "Problemler konusunda doğru oranı %80.",
      "Son 4 haftadaki 4 ödevin hepsi teslim edildi.",
    ],
    calisilacaklar: [
      { konu: "Dil Bilgisi (Türkçe)", neden: "10 soruda doğru oranı %30." },
    ],
    haftalikPlan: [
      "Dil Bilgisi: günde 20 soru çöz.",
      "Hafta sonu bir deneme çöz.",
    ],
  };

  it("kurala uyan analiz geçer", () => {
    expect(checkInsight(good, payload)).toMatchObject({ ok: true });
  });

  it("yükte olmayan sayı reddedilir", () => {
    const bad = { ...good, ozet: "Son denemede net 7,5 düştü." };
    expect(checkInsight(bad, payload)).toEqual({
      ok: false,
      reason: "unknown_number",
    });
  });

  it("planda küçük tam sayı serbest, büyük ya da kesirli değil", () => {
    expect(
      checkInsight(
        { ...good, haftalikPlan: ["Günde 40 dakika tekrar."] },
        payload
      ).ok
    ).toBe(true);
    expect(
      checkInsight(
        { ...good, haftalikPlan: ["Günde 2,5 saat çalış."] },
        payload
      ).ok
    ).toBe(false);
  });

  it("yargı ve teşhis sözcükleri reddedilir", () => {
    for (const word of ["tembel", "Başarısız", "dikkat eksikliği"]) {
      const bad = { ...good, gucluYanlar: [`Öğrenci ${word} görünüyor.`] };
      expect(checkInsight(bad, payload)).toEqual({
        ok: false,
        reason: "forbidden_word",
      });
    }
  });

  it("biçim ve sınırlar", () => {
    expect(checkInsight({ ...good, ozet: "" }, payload)).toEqual({
      ok: false,
      reason: "shape",
    });
    expect(checkInsight({ ...good, ozet: "a".repeat(401) }, payload)).toEqual({
      ok: false,
      reason: "too_long",
    });
    expect(
      checkInsight({ ...good, gucluYanlar: ["a", "b", "c", "d"] }, payload)
    ).toEqual({ ok: false, reason: "too_many" });
    expect(checkInsight({ ...good, haftalikPlan: [] }, payload)).toEqual({
      ok: false,
      reason: "too_many",
    });
    expect(checkInsight("metin", payload)).toEqual({
      ok: false,
      reason: "shape",
    });
  });

  it("yer tutucu analiz kendi denetiminden geçer", () => {
    expect(checkInsight(placeholderInsight(payload), payload).ok).toBe(true);
    const empty = buildInsightPayload({ nets: [] }, { topics: [] });
    expect(checkInsight(placeholderInsight(empty), empty).ok).toBe(true);
  });
});

describe("aiInsight — maliyet", () => {
  it("Haiku 5.5 fiyatı, bilinmeyen model pahalı varsayılır", () => {
    expect(costMicroUsd("claude-haiku-5-5", 3000, 600)).toBe(600);
    expect(costMicroUsd("bilinmeyen", 1000, 0)).toBe(10000);
  });
});
