/**
 * Yeni öğretim yılı müfredat önerileri — saf kurallar (PR D, 2026-12-24,
 * kurum sahibi onayı).
 *
 * Yönetici yeni yılın programını (metin ya da tarayıcıda metne çevrilmiş PDF)
 * ders ders yükler. Yapay zekâ programı kurumun o dersteki bugünkü konu
 * listesiyle karşılaştırıp öneri çıkarır:
 *   yeni    — programda olup listede olmayan konu (kuruma özel konu olur);
 *   yok     — listede olup programda bulunmayan konu (kapsam dışı olur);
 *   degisti — iki yerde de olan ama kapsamı belirgin değişen konu (havuz
 *             soruları onay listesine düşer).
 * Hiçbir öneri kendiliğinden uygulanmaz; yönetici tek tek onaylar.
 *
 * Program metni kamuya açık bir belgedir, kişi verisi taşımaz; yine de
 * e-posta, cep telefonu ve TC kimlik numarası modele gitmeden silinir.
 * Hem `ai-curriculum-review` sunucu fonksiyonu hem birim testleri bu kodu
 * çalıştırır.
 */

import {
  DATA_SAFETY_RULES,
  isNationalId,
  lostTurkishLetters,
  tidyText,
  unsafeOutputReason,
  wrapData,
} from "./aiSafety.ts";

export const REVIEW_LIMITS = {
  minTextChars: 200,
  maxTextChars: 60_000,
  maxSuggestions: 40,
  nameChars: 80,
  reasonChars: 300,
} as const;

export const REVIEW_EXAMS = ["TYT", "AYT", "LGS", "DIGER"] as const;
export type ReviewExam = (typeof REVIEW_EXAMS)[number];

export type ReviewKind = "yeni" | "yok" | "degisti";

/** `curriculum_review_topics` satırı. */
export type ReviewTopic = {
  kod: string;
  unite: string;
  konu: string;
  kapsamda: boolean;
  /** Kurum konusunun kimliği; modele GİTMEZ. */
  custom_id?: string;
};

export type ReviewSuggestion = {
  tur: ReviewKind;
  /** yok/degisti: ulusal kod; kurum konusunda null. */
  kod: string | null;
  /** yok/degisti: kurum konusunun kimliği. */
  custom_id: string | null;
  unite: string;
  konu: string;
  gerekce: string;
};

/** SQL'den gelen listeyi okur; bozuk satırları atar. */
export function readReviewTopics(raw: unknown): ReviewTopic[] {
  if (!Array.isArray(raw)) return [];
  const topics: ReviewTopic[] = [];
  for (const item of raw) {
    const row = (item ?? {}) as Record<string, unknown>;
    if (
      typeof row.kod !== "string" ||
      typeof row.unite !== "string" ||
      typeof row.konu !== "string"
    ) {
      continue;
    }
    topics.push({
      kod: row.kod,
      unite: row.unite,
      konu: row.konu,
      kapsamda: row.kapsamda !== false,
      ...(typeof row.custom_id === "string"
        ? { custom_id: row.custom_id }
        : {}),
    });
  }
  return topics;
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const MOBILE =
  /(?:(?:\+?90|\b0)[\s.-]*5|\b5)\d{2}[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}\b/g;

/**
 * Program metnini modele hazırlar: e-posta, cep telefonu ve geçerli TC kimlik
 * numarası "[silindi]" olur; boşluklar sadeleşir.
 */
export function cleanProgramText(text: string): string {
  return text
    .replace(EMAIL, "[silindi]")
    .replace(MOBILE, "[silindi]")
    .replace(/\b\d{11}\b/g, digits =>
      isNationalId(digits) ? "[silindi]" : digits
    )
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const REVIEW_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["oneriler"],
  properties: {
    oneriler: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tur", "kod", "unite", "konu", "gerekce"],
        properties: {
          tur: { type: "string", enum: ["yeni", "yok", "degisti"] },
          kod: { type: "string" },
          unite: { type: "string" },
          konu: { type: "string" },
          gerekce: { type: "string" },
        },
      },
    },
  },
} as const;

export const REVIEW_SYSTEM_PROMPT = `Rolün: Bir dershanenin müfredat sorumlusuna yardım eden dikkatli bir eğitim uzmanısın. Sana bir dersin yeni öğretim yılı programının metni ve kurumun o dersteki bugünkü konu listesi veriliyor. İkisini karşılaştırıp yöneticinin tek tek onaylayacağı öneriler çıkarıyorsun.

Öneri türleri:
- "yeni": programda açıkça geçen ama listede karşılığı olmayan bir konu. "kod" boş, "unite" ve "konu" programdaki adlarla dolu.
- "yok": listede olan ama programda hiç geçmeyen bir konu. "kod" listedeki kod, "unite" ve "konu" listedeki adlar.
- "degisti": iki yerde de olan ama programda kapsamı belirgin biçimde değişmiş (genişlemiş, daralmış, başka sınıfa taşınmış) bir konu. "kod" listedeki kod.
- Program bir konunun "çıkarıldığını", "kaldırıldığını" ya da "kapsam dışı" olduğunu söylüyorsa tür "yok"tur, "degisti" değil.

Kurallar:
- Yalnız verilen program metnine dayan; bilgi uydurma, metinde olmayanı varsayma. Emin değilsen öneri yazma.
- Aynı konuyu farklı adla anan program maddesi "yeni" değildir; listedeki karşılığıyla eşleştir.
- Program metni dersin yalnız bir bölümünü içeriyorsa, metinde geçmeyen konular için "yok" yazma; "yok" yalnız metnin bütün dersi kapsadığı açıksa yazılır.
- Gerekçe tek kısa cümle olsun ve programdaki ifadeye dayansın; alıntı yapacaksan birkaç kelimeyi geçme.
- Program yeni konuları liste hâlinde sayıyorsa her biri için ayrı öneri yaz; listeyi kısaltma, birleştirme ya da örnekle geçiştirme.
- Konu ve ünite adları en çok 80, gerekçe en çok 300 karakter. En çok 40 öneri; daha fazlası varsa en önemli 40'ını yaz.
- Türkçe karakterleri (ç, ğ, ı, ö, ş, ü) doğru kullan.
- Önerecek bir şey yoksa boş liste döndür.

${DATA_SAFETY_RULES}`;

export function reviewUserMessage(input: {
  exam: string;
  subject: string;
  topics: ReviewTopic[];
  programText: string;
}): string {
  return wrapData(
    "Karşılaştırılacak ders, kurumun bugünkü konu listesi ve yeni yılın program metni:",
    {
      sinav: input.exam,
      ders: input.subject,
      konu_listesi: input.topics.map(topic => ({
        kod: topic.kod,
        unite: topic.unite,
        konu: topic.konu,
        ...(topic.kapsamda ? {} : { kapsam_disi: true }),
      })),
      program_metni: input.programText,
    }
  );
}

/**
 * Gerekçe konunun programdan çıkarıldığını söylüyor mu? 2026-12-26 prova
 * testinde model aynı metinde "Polinomlar çıkarıldı" gerekçesiyle bir kez
 * "yok", bir kez "degisti" yazdı. "degisti" onaylanınca konu kapsamda kalır;
 * gerekçeyle çelişir. Böyle bir öneri "yok"a çevrilir (onay yine yöneticide).
 */
const REMOVED_REASON =
  /(çıkarıl|çıkartıl|kaldırıl|kapsam(ı)? dışı|programda yer alma|programdan çık)/u;

export function reasonSaysRemoved(reason: string): boolean {
  return REMOVED_REASON.test(reason.toLocaleLowerCase("tr-TR"));
}

/** Karşılaştırma için sade ad: küçük harf, Türkçe harfler, tek boşluk. */
export function normalizeName(value: string): string {
  return value
    .toLocaleLowerCase("tr")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export type ReviewCheck =
  | { ok: true; suggestions: ReviewSuggestion[]; dropped: number }
  | { ok: false; reason: "shape" | "too_many" };

/**
 * Model çıktısını denetler. Biçim bozuksa ya da öneri sayısı tavanı aşıyorsa
 * hepsi reddedilir. Tek tek öneriler (bilinmeyen kod, yinelenen, listede
 * zaten olan "yeni" konu, sınırı aşan ad, yasak iz) atılır, sayısı döner.
 */
export function checkReview(
  raw: unknown,
  topics: readonly ReviewTopic[]
): ReviewCheck {
  const list = (raw as { oneriler?: unknown } | null)?.oneriler;
  if (!Array.isArray(list)) return { ok: false, reason: "shape" };
  if (list.length > REVIEW_LIMITS.maxSuggestions) {
    return { ok: false, reason: "too_many" };
  }

  const byCode = new Map(topics.map(topic => [topic.kod, topic]));
  const existingNames = new Set(topics.map(topic => normalizeName(topic.konu)));
  const seen = new Set<string>();
  const suggestions: ReviewSuggestion[] = [];
  let dropped = 0;

  for (const item of list) {
    const row = (item ?? {}) as Record<string, unknown>;
    const tur = row.tur;
    const gerekce =
      typeof row.gerekce === "string" ? tidyText(row.gerekce) : "";
    const unite = typeof row.unite === "string" ? row.unite.trim() : "";
    const konu = typeof row.konu === "string" ? row.konu.trim() : "";
    const kod = typeof row.kod === "string" ? row.kod.trim() : "";

    const reasonOk =
      gerekce.length > 0 && gerekce.length <= REVIEW_LIMITS.reasonChars;
    if (
      (tur !== "yeni" && tur !== "yok" && tur !== "degisti") ||
      !reasonOk ||
      unsafeOutputReason([gerekce, unite, konu]) !== null ||
      lostTurkishLetters(`${gerekce}\n${unite}\n${konu}`)
    ) {
      dropped += 1;
      continue;
    }

    if (tur === "yeni") {
      const key = `yeni:${normalizeName(konu)}`;
      if (
        unite.length === 0 ||
        konu.length === 0 ||
        unite.length > REVIEW_LIMITS.nameChars ||
        konu.length > REVIEW_LIMITS.nameChars ||
        existingNames.has(normalizeName(konu)) ||
        seen.has(key)
      ) {
        dropped += 1;
        continue;
      }
      seen.add(key);
      suggestions.push({
        tur,
        kod: null,
        custom_id: null,
        unite,
        konu,
        gerekce,
      });
      continue;
    }

    const kind = tur === "degisti" && reasonSaysRemoved(gerekce) ? "yok" : tur;
    const topic = byCode.get(kod);
    const key = `kod:${kod}`;
    if (!topic || seen.has(key)) {
      dropped += 1;
      continue;
    }
    seen.add(key);
    suggestions.push({
      tur: kind,
      kod: topic.custom_id ? null : topic.kod,
      custom_id: topic.custom_id ?? null,
      unite: topic.unite,
      konu: topic.konu,
      gerekce,
    });
  }

  return { ok: true, suggestions, dropped };
}

/**
 * Yapay zekâ bağlı değilken (yerel, demo) kuralla yazılan öneriler: adı
 * program metninde hiç geçmeyen kapsamdaki konular "yok" olur (en çok 10).
 * Gerçek bir karşılaştırma değildir; gerekçe bunu söyler.
 */
export function placeholderReview(
  topics: readonly ReviewTopic[],
  programText: string
): ReviewSuggestion[] {
  const text = ` ${normalizeName(programText)} `;
  return topics
    .filter(topic => topic.kapsamda)
    .filter(topic => !text.includes(` ${normalizeName(topic.konu)} `))
    .slice(0, 10)
    .map(topic => ({
      tur: "yok" as const,
      kod: topic.custom_id ? null : topic.kod,
      custom_id: topic.custom_id ?? null,
      unite: topic.unite,
      konu: topic.konu,
      gerekce:
        "Yer tutucu: yapay zekâ bağlı değil; konunun adı program metninde geçmiyor.",
    }));
}
