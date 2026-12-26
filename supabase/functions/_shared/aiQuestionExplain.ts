/**
 * "Anlamadım" açıklaması — saf kurallar (C3, 2026-12-24, kurum sahibi onayı).
 *
 * Öğrenci havuz sorusunun çözümünü anlamadığını söyleyince yapay zekâ aynı
 * çözümü daha basit, adım adım anlatır. Açıklama soruya kaydedilir; sonra
 * basan öğrenci aynısını yapay zekâ çağrılmadan görür. Hem `ai-explain-question`
 * sunucu fonksiyonu hem birim testleri bu kodu çalıştırır.
 *
 * Modele yalnız soru, seçenekler, doğru cevap ve mevcut çözüm gider; öğrenci
 * bilgisi gitmez.
 */

import {
  DATA_SAFETY_RULES,
  lostTurkishLetters,
  tidyText,
  unsafeOutputReason,
  wrapData,
} from "./aiSafety.ts";
import { solutionReaches } from "./aiSimilarQuestions.ts";

/** Öğrenci başına günlük yeni açıklama (kurum sahibi, 2026-12-24); sayım `mark_question_confused`. */
export const EXPLAIN_DAILY_LIMIT = 10;

export const EXPLAIN_LIMITS = {
  minSteps: 2,
  maxSteps: 6,
  stepChars: 400,
  tipChars: 300,
} as const;

export type Explanation = { adimlar: string[]; ipucu: string };

export type ExplainQuestion = {
  soru: string;
  secenekler: string[];
  dogru: string;
  cozum: string;
};

const LETTERS = ["A", "B", "C", "D", "E"] as const;

/** Havuz sorusunun içeriğinden modele gidecek alanlar; eksikse null. */
export function readExplainQuestion(content: unknown): ExplainQuestion | null {
  if (!content || typeof content !== "object") return null;
  const row = content as Record<string, unknown>;
  const secenekler = row.secenekler;
  if (
    typeof row.soru !== "string" ||
    !Array.isArray(secenekler) ||
    secenekler.length !== 5 ||
    !secenekler.every(option => typeof option === "string") ||
    typeof row.dogru !== "string" ||
    !(LETTERS as readonly string[]).includes(row.dogru)
  ) {
    return null;
  }
  return {
    soru: row.soru,
    secenekler: secenekler as string[],
    dogru: row.dogru,
    cozum: typeof row.cozum === "string" ? row.cozum : "",
  };
}

/** Doğru seçeneğin metni. */
export function correctOption(question: ExplainQuestion): string {
  return question.secenekler[LETTERS.indexOf(question.dogru as never)] ?? "";
}

export const EXPLAIN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["adimlar", "ipucu"],
  properties: {
    adimlar: { type: "array", items: { type: "string" } },
    ipucu: { type: "string" },
  },
} as const;

export const EXPLAIN_SYSTEM_PROMPT = `Rolün: Türkiye'de YKS (TYT/AYT) ve LGS'ye hazırlanan öğrencilere ders veren sabırlı bir dershane öğretmenisin. Bir öğrenci bir sorunun çözümünü okudu ve anlamadığını söyledi. Aynı çözümü ona daha basit, adım adım anlatıyorsun.

Görev:
- Veride soru, seçenekler, doğru cevabın harfi ("dogru") ve kısa bir çözüm ("cozum") var. Cevap değişmez: doğru cevap verilen harftir; başka bir sonuca varma.
- Çözümü 2 ile 6 arasında kısa adıma böl ("adimlar"). Her adım tek bir iş yapsın ve neden yapıldığını bir cümleyle söylesin. Gerekirse kullanılan kuralı ya da tanımı ilk adımda basitçe hatırlat.
- Son adımda doğru seçeneğin metnini AYNEN yaz ("... = 9 olur, yani cevap 9." gibi).
- "ipucu": bu tür soruda bir dahaki sefere neye dikkat etmesi gerektiğini tek cümleyle yaz.

Dil ve biçim:
- Türkçe, sade ve sıcak; lise öğrencisinin anlayacağı sözcüklerle. Öğrenciyi yargılama, "kolay", "basit zaten" deme.
- Matematik ifadelerini düz metinle yaz (x^2 + 3x = 10, √2, 3/4); LaTeX kullanma. Adımların başına numara koyma.
- Her adım en çok ${EXPLAIN_LIMITS.stepChars}, ipucu en çok ${EXPLAIN_LIMITS.tipChars} karakter.

${DATA_SAFETY_RULES}`;

export function explainUserMessage(question: ExplainQuestion): string {
  return wrapData("Öğrencinin anlamadığı soru ve mevcut çözümü:", {
    soru: question.soru,
    secenekler: question.secenekler.map(
      (option, index) => `${LETTERS[index]}) ${option}`
    ),
    dogru: question.dogru,
    cozum: question.cozum,
  });
}

export type ExplainCheck =
  { ok: true; explanation: Explanation } | { ok: false; reason: string };

/** Açıklama gösterilebilir mi? Biçim, uzunluk, cevaba varış, güvenlik izi. */
export function checkExplanation(
  raw: unknown,
  question: ExplainQuestion
): ExplainCheck {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "shape" };
  const row = raw as Record<string, unknown>;
  if (!Array.isArray(row.adimlar) || typeof row.ipucu !== "string") {
    return { ok: false, reason: "shape" };
  }
  const adimlar = row.adimlar
    .filter((step): step is string => typeof step === "string")
    .map(step => tidyText(step))
    .filter(step => step.length > 0);
  const ipucu = tidyText(row.ipucu);
  if (
    adimlar.length !== row.adimlar.length ||
    adimlar.length < EXPLAIN_LIMITS.minSteps ||
    adimlar.length > EXPLAIN_LIMITS.maxSteps
  ) {
    return { ok: false, reason: "step_count" };
  }
  if (
    adimlar.some(step => step.length > EXPLAIN_LIMITS.stepChars) ||
    ipucu.length > EXPLAIN_LIMITS.tipChars
  ) {
    return { ok: false, reason: "length" };
  }
  if (!solutionReaches(adimlar[adimlar.length - 1], correctOption(question))) {
    return { ok: false, reason: "answer" };
  }
  if (lostTurkishLetters([...adimlar, ipucu].join("\n"))) {
    return { ok: false, reason: "turkish_letters" };
  }
  const unsafe = unsafeOutputReason([...adimlar, ipucu]);
  if (unsafe) return { ok: false, reason: unsafe };
  return { ok: true, explanation: { adimlar, ipucu } };
}

/** Yer tutucu (API anahtarı yokken); gerçek çıktı gibi denetimden geçer. */
export function placeholderExplanation(question: ExplainQuestion): Explanation {
  return {
    adimlar: [
      "Bu bir yer tutucudur: yapay zekâ bağlanana kadar kuralla yazılır ve gerçek bir anlatım değildir.",
      `Bu sorunun doğru cevabı ${question.dogru} seçeneğidir: ${correctOption(question)}`,
    ],
    ipucu: "Anlamadığın adımı öğretmenine sorabilirsin.",
  };
}
