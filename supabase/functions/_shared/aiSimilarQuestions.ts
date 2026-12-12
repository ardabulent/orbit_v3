/**
 * Yapay zekâ benzer soru — saf kurallar (6.6 / YZ3, 2026-12-13).
 *
 * `aiInsight.ts` (YZ1) ile aynı düzen: hem `ai-similar-questions` sunucu
 * fonksiyonu hem birim testleri aynı kodu çalıştırır.
 *
 * Kurum sahibinin kararları (2026-12-12): benzer soruyu yapay zekâ yazar, en
 * çok 3; soru fotoğrafı uyarıyla ve kullanıcının onayıyla gider (fotoğrafta ad
 * olmamalı); öğrenci günde en çok 5 kez üretir. Öğrencinin adı ve numarası
 * hiç okunmaz; `buildSimilarPayload` yalnız izin listesini kopyalar.
 */

import { FORBIDDEN_WORDS } from "./aiInsight.ts";

// ---------------------------------------------------------------------------
// Girdi
// ---------------------------------------------------------------------------

export type SimilarPayload = {
  ders: string;
  konu: string;
  not: string;
  sinav: string | null;
  soruNo: number | null;
  verilen: string | null;
  dogru: string | null;
};

export const DAILY_LIMIT = 5;

function shortText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function letter(value: unknown): string | null {
  return typeof value === "string" && /^[A-E]$/.test(value) ? value : null;
}

/** `ai_similar_question_source` çıktısından gönderilecek bilgi (izin listesi). */
export function buildSimilarPayload(source: unknown): SimilarPayload {
  const s = (source ?? {}) as Record<string, unknown>;
  const sinav = shortText(s.sinav, 80);
  const soruNo =
    typeof s.soruNo === "number" && Number.isInteger(s.soruNo)
      ? s.soruNo
      : null;
  return {
    ders: shortText(s.ders, 60),
    konu: shortText(s.konu, 80),
    not: shortText(s.not, 1000),
    sinav: sinav === "" ? null : sinav,
    soruNo,
    verilen: letter(s.verilen),
    dogru: letter(s.dogru),
  };
}

/** Fotoğraf yoksa soru yazmaya yetecek bilgi var mı? */
export function similarPayloadHasData(
  payload: SimilarPayload,
  hasPhoto: boolean
): boolean {
  return hasPhoto || payload.konu !== "" || payload.not !== "";
}

// ---------------------------------------------------------------------------
// Çıktı
// ---------------------------------------------------------------------------

export type SimilarQuestion = {
  soru: string;
  /** A'dan E'ye beş seçenek, sırayla. */
  secenekler: string[];
  dogru: "A" | "B" | "C" | "D" | "E";
  cozum: string;
};

export type SimilarQuestions = { sorular: SimilarQuestion[] };

export const SIMILAR_LIMITS = {
  questions: 3,
  options: 5,
  questionChars: 700,
  optionChars: 200,
  solutionChars: 700,
} as const;

export const SIMILAR_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sorular"],
  properties: {
    sorular: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["soru", "secenekler", "dogru", "cozum"],
        properties: {
          soru: { type: "string" },
          secenekler: { type: "array", items: { type: "string" } },
          dogru: { type: "string", enum: ["A", "B", "C", "D", "E"] },
          cozum: { type: "string" },
        },
      },
    },
  },
} as const;

export type SimilarCheck =
  { ok: true; questions: SimilarQuestions } | { ok: false; reason: string };

/**
 * Claude'un cevabı öğrenciye gösterilebilir mi? Biçim (1–3 soru, her birinde
 * A–E beş dolu ve birbirinden farklı seçenek, tek doğru harf), uzunluk ve
 * yasak sözcük. Sayılar serbesttir: matematik sorusu yeni sayı içerir.
 */
export function checkSimilarQuestions(raw: unknown): SimilarCheck {
  const value = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(value.sorular)) return { ok: false, reason: "shape" };
  const L = SIMILAR_LIMITS;
  if (value.sorular.length === 0 || value.sorular.length > L.questions) {
    return { ok: false, reason: "too_many" };
  }

  const sorular: SimilarQuestion[] = [];
  for (const item of value.sorular) {
    const row = (item ?? {}) as Record<string, unknown>;
    const soru = typeof row.soru === "string" ? row.soru.trim() : "";
    const cozum = typeof row.cozum === "string" ? row.cozum.trim() : "";
    const dogru = letter(row.dogru);
    const secenekler = Array.isArray(row.secenekler)
      ? row.secenekler.map(option =>
          typeof option === "string" ? option.trim() : ""
        )
      : null;
    if (!soru || !cozum || !dogru || !secenekler) {
      return { ok: false, reason: "shape" };
    }
    if (
      secenekler.length !== L.options ||
      secenekler.some(option => option === "") ||
      new Set(secenekler.map(option => option.toLocaleLowerCase("tr-TR")))
        .size !== L.options
    ) {
      return { ok: false, reason: "options" };
    }
    if (
      soru.length > L.questionChars ||
      cozum.length > L.solutionChars ||
      secenekler.some(option => option.length > L.optionChars)
    ) {
      return { ok: false, reason: "too_long" };
    }
    sorular.push({
      soru,
      secenekler,
      dogru: dogru as SimilarQuestion["dogru"],
      cozum,
    });
  }

  const allText = sorular
    .flatMap(row => [row.soru, row.cozum, ...row.secenekler])
    .join("\n")
    .toLocaleLowerCase("tr-TR");
  if (FORBIDDEN_WORDS.some(word => allText.includes(word))) {
    return { ok: false, reason: "forbidden_word" };
  }

  return { ok: true, questions: { sorular } };
}

// ---------------------------------------------------------------------------
// Claude'a giden metin
// ---------------------------------------------------------------------------

export const SIMILAR_SYSTEM_PROMPT = `Bir dershane öğrencisinin yanlış soru defterindeki bir soruya benzer, YENİ çoktan seçmeli sorular yazıyorsun. Soruları öğrenci çözecek; öğretmeni ve velisi de görebilir.

Kurallar:
- 1 ile 3 arasında soru yaz. Aynı ders ve konuda, yaklaşık aynı zorlukta olsun; aynı beceriyi farklı sayılar, durumlar ya da ifadelerle ölçsün. Asıl soruyu kopyalama.
- Fotoğraf verildiyse yalnız sorunun ne olduğunu anlamak için kullan. Fotoğrafta ad, numara, okul ya da başka kişisel bilgi görürsen yok say; sorulara ve çözümlere hiçbirini yazma.
- Her soruda A'dan E'ye sırayla tam 5 seçenek olsun (seçeneğin başına harf yazma), yalnız biri doğru olsun; "dogru" alanına doğru seçeneğin harfini yaz. Seçenekler birbirinden farklı olsun.
- "cozum" alanına kısa, adım adım çözüm yaz. Cevabını kendin kontrol et: çözüm doğru seçeneğe varmalı.
- Türkçe yaz. Matematik ifadelerini düz metinle yaz (ör. x^2 + 3x = 10, √2, 3/4); LaTeX kullanma.
- Öğrenciyi etiketleme ya da yargılama.
- Biçim: her soru en çok 700, her seçenek en çok 200, her çözüm en çok 700 karakter.`;

export function similarUserMessage(payload: SimilarPayload): string {
  return `Yanlış yapılan sorunun bilgisi (JSON; "not" öğrencinin kendi notu, "verilen" öğrencinin işaretlediği, "dogru" doğru cevap; boş alanlar bilinmiyor demektir):\n${JSON.stringify(payload)}`;
}

// ---------------------------------------------------------------------------
// Yer tutucu (API anahtarı yokken)
// ---------------------------------------------------------------------------

export function placeholderSimilarQuestions(
  payload: SimilarPayload
): SimilarQuestions {
  const konu = payload.konu || payload.ders || "bu konu";
  return {
    sorular: [
      {
        soru: `Örnek soru (${konu}): Yapay zekâ henüz bağlanmadı; gerçek benzer sorular bağlandıktan sonra burada görünecek. Bu örnekte doğru seçenek hangisidir?`,
        secenekler: [
          "Yer tutucu seçenek",
          "Bu metin kuralla yazıldı",
          "Gerçek soru değildir",
          "Öğretmeninize danışın",
          "Yeniden deneyin",
        ],
        dogru: "B",
        cozum:
          "Bu bir yer tutucudur: yapay zekâ bağlanana kadar kuralla yazılır ve bir sorunun çözümü değildir.",
      },
    ],
  };
}
