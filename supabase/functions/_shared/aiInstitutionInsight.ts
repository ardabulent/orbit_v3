/**
 * Yapay zekâ kurum analizi — saf kurallar (6.6 / YZ2, 2026-12-13).
 *
 * `aiInsight.ts` (YZ1) ile aynı düzen: hem `ai-institution-insight` sunucu
 * fonksiyonu hem birim testleri aynı kodu çalıştırır.
 *
 * Kurum sahibinin kararları (2026-12-13): dışarıya akademik ve devam
 * toplamları gider, ödeme verisi gitmez; sınıf adları gider; analizi yalnız
 * yönetici görür. Öğrenci adı hiçbir durumda gitmez: `ai_institution_facts`
 * zaten ad döndürmez, `buildInstitutionPayload` yalnız izin listesindeki
 * alanları kopyalar.
 */

import { FORBIDDEN_WORDS, numbersIn, payloadNumbers } from "./aiInsight.ts";
import {
  DATA_SAFETY_RULES,
  lostTurkishLetters,
  tidyText,
  unsafeOutputReason,
  wrapData,
} from "./aiSafety.ts";

// ---------------------------------------------------------------------------
// Girdi
// ---------------------------------------------------------------------------

export type InstitutionPayload = {
  siniflar: {
    ad: string;
    ogrenci: number;
    devamYuzde: number | null;
    odevYuzde: number | null;
    denemeOrtalamaNet: number | null;
  }[];
  haftalar: {
    hafta: string;
    devamYuzde: number | null;
    odevYuzde: number | null;
  }[];
  denemeler: {
    ad: string;
    tarih: string;
    ortalamaNet: number;
    katilim: number;
  }[];
  /** Eşikler raporlardaki dikkat listesiyle aynı (devam %80, ödev %60). */
  dikkat: {
    ogrenci: number;
    devamDusuk: number;
    odevDusuk: number;
    devamEsikYuzde: number;
    odevEsikYuzde: number;
  };
  konular: { ders: string; konu: string; soru: number; dogruYuzde: number }[];
};

const MAX_CLASSES = 40;
const MAX_TOPICS = 12;
/** `ai_institution_facts` ile aynı eşikler. */
const ATTENDANCE_THRESHOLD = 80;
const HOMEWORK_THRESHOLD = 60;

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function maybe(value: unknown): number | null {
  const n = num(value);
  return n === null ? null : round1(n);
}

function shortText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.map(row => (row ?? {}) as Record<string, unknown>)
    : [];
}

/** `ai_institution_facts` çıktısından adsız yük (izin listesi). */
export function buildInstitutionPayload(facts: unknown): InstitutionPayload {
  const f = (facts ?? {}) as Record<string, unknown>;
  const dikkat = (f.dikkat ?? {}) as Record<string, unknown>;

  return {
    siniflar: rows(f.siniflar)
      .map(row => ({
        ad: shortText(row.ad, 60),
        ogrenci: num(row.ogrenci) ?? 0,
        devamYuzde: maybe(row.devamYuzde),
        odevYuzde: maybe(row.odevYuzde),
        denemeOrtalamaNet: maybe(row.denemeOrtalamaNet),
      }))
      .filter(row => row.ad !== "" && row.ogrenci > 0)
      .slice(0, MAX_CLASSES),
    haftalar: rows(f.haftalar).map(row => ({
      hafta: shortText(row.hafta, 10),
      devamYuzde: maybe(row.devamYuzde),
      odevYuzde: maybe(row.odevYuzde),
    })),
    denemeler: rows(f.denemeler)
      .map(row => {
        const net = num(row.ortalamaNet);
        if (net === null) return null;
        return {
          ad: shortText(row.ad, 80),
          tarih: shortText(row.tarih, 10),
          ortalamaNet: round1(net),
          katilim: num(row.katilim) ?? 0,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null),
    dikkat: {
      ogrenci: num(dikkat.ogrenci) ?? 0,
      devamDusuk: num(dikkat.devamDusuk) ?? 0,
      odevDusuk: num(dikkat.odevDusuk) ?? 0,
      devamEsikYuzde: ATTENDANCE_THRESHOLD,
      odevEsikYuzde: HOMEWORK_THRESHOLD,
    },
    konular: rows(f.konular)
      .map(row => ({
        ders: shortText(row.ders, 60),
        konu: shortText(row.konu, 80),
        soru: num(row.soru) ?? 0,
        dogruYuzde: num(row.dogruYuzde) ?? 0,
      }))
      .filter(row => row.konu !== "" && row.soru > 0)
      .slice(0, MAX_TOPICS),
  };
}

/** Yorum yazmaya yetecek veri var mı? */
export function institutionPayloadHasData(
  payload: InstitutionPayload
): boolean {
  return (
    payload.denemeler.length > 0 ||
    payload.konular.length > 0 ||
    payload.siniflar.some(
      row => row.devamYuzde !== null || row.odevYuzde !== null
    )
  );
}

// ---------------------------------------------------------------------------
// Çıktı
// ---------------------------------------------------------------------------

export type InstitutionInsight = {
  ozet: string;
  gucluYanlar: string[];
  oncelikler: { baslik: string; neden: string }[];
  oneriler: string[];
};

export const INSTITUTION_LIMITS = {
  summaryChars: 500,
  itemChars: 200,
  strengths: 3,
  priorities: 3,
  suggestions: 3,
  /** Önerilerde serbest küçük sayılar (ör. "haftada 2 deneme"). */
  suggestionFreeNumberMax: 100,
} as const;

export const INSTITUTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ozet", "gucluYanlar", "oncelikler", "oneriler"],
  properties: {
    ozet: { type: "string" },
    gucluYanlar: { type: "array", items: { type: "string" } },
    oncelikler: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["baslik", "neden"],
        properties: {
          baslik: { type: "string" },
          neden: { type: "string" },
        },
      },
    },
    oneriler: { type: "array", items: { type: "string" } },
  },
} as const;

export type InstitutionCheck =
  { ok: true; insight: InstitutionInsight } | { ok: false; reason: string };

function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (!value.every(item => typeof item === "string")) return null;
  return (value as string[]).map(item => tidyText(item)).filter(Boolean);
}

/**
 * Claude'un cevabı yöneticiye gösterilebilir mi? YZ1 ile aynı kurallar:
 * biçim ve uzunluk, yasak sözcük yok, özet/güçlü yan/öncelik metinlerindeki
 * her sayı yükte var; önerilerde yalnız küçük tam sayılar serbest.
 */
export function checkInstitutionInsight(
  raw: unknown,
  payload: InstitutionPayload
): InstitutionCheck {
  const value = (raw ?? {}) as Record<string, unknown>;
  const ozet = typeof value.ozet === "string" ? tidyText(value.ozet) : "";
  const gucluYanlar = stringList(value.gucluYanlar);
  const oneriler = stringList(value.oneriler);
  const onceliklerRaw = Array.isArray(value.oncelikler)
    ? value.oncelikler
    : null;

  if (!ozet || !gucluYanlar || !oneriler || !onceliklerRaw) {
    return { ok: false, reason: "shape" };
  }
  const oncelikler: { baslik: string; neden: string }[] = [];
  for (const item of onceliklerRaw) {
    const row = (item ?? {}) as Record<string, unknown>;
    if (typeof row.baslik !== "string" || typeof row.neden !== "string") {
      return { ok: false, reason: "shape" };
    }
    oncelikler.push({
      baslik: tidyText(row.baslik),
      neden: tidyText(row.neden),
    });
  }

  const L = INSTITUTION_LIMITS;
  if (ozet.length > L.summaryChars) return { ok: false, reason: "too_long" };
  if (
    gucluYanlar.length > L.strengths ||
    oncelikler.length > L.priorities ||
    oneriler.length === 0 ||
    oneriler.length > L.suggestions
  ) {
    return { ok: false, reason: "too_many" };
  }
  const items = [
    ...gucluYanlar,
    ...oneriler,
    ...oncelikler.flatMap(row => [row.baslik, row.neden]),
  ];
  if (items.some(item => item.length === 0 || item.length > L.itemChars)) {
    return { ok: false, reason: "too_long" };
  }

  const allText = [ozet, ...items].join("\n").toLocaleLowerCase("tr-TR");
  if (FORBIDDEN_WORDS.some(word => allText.includes(word))) {
    return { ok: false, reason: "forbidden_word" };
  }

  const known = payloadNumbers(payload);
  const strict = [
    ozet,
    ...gucluYanlar,
    ...oncelikler.flatMap(row => [row.baslik, row.neden]),
  ];
  for (const text of strict) {
    for (const n of numbersIn(text)) {
      if (!known.has(round1(n))) return { ok: false, reason: "unknown_number" };
    }
  }
  for (const text of oneriler) {
    for (const n of numbersIn(text)) {
      const free = Number.isInteger(n) && n <= L.suggestionFreeNumberMax;
      if (!free && !known.has(round1(n))) {
        return { ok: false, reason: "unknown_number" };
      }
    }
  }

  const unsafe = unsafeOutputReason([
    ozet,
    ...gucluYanlar,
    ...oncelikler.flatMap(row => [row.baslik, row.neden]),
    ...oneriler,
  ]);
  if (unsafe) return { ok: false, reason: `unsafe_${unsafe}` };
  if (
    lostTurkishLetters(
      [
        ozet,
        ...gucluYanlar,
        ...oncelikler.flatMap(row => [row.baslik, row.neden]),
        ...oneriler,
      ].join("\n")
    )
  ) {
    return { ok: false, reason: "turkish_letters" };
  }

  return { ok: true, insight: { ozet, gucluYanlar, oncelikler, oneriler } };
}

// ---------------------------------------------------------------------------
// Claude'a giden metin
// ---------------------------------------------------------------------------

export const INSTITUTION_SYSTEM_PROMPT = `Rolün: Dershanelere danışmanlık yapan deneyimli bir eğitim yöneticisisin. Bir dershanenin son dört haftasına bakıp yöneticiye kısa, nesnel ve uygulanabilir bir analiz yazıyorsun. Analizi kurumun yöneticisi okuyacak.

Kurallar:
- Türkçe, sade ve nesnel yaz. Sınıf ve konu adlarını verideki gibi kullanabilirsin.
- Yalnız verilen sayıları kullan. Yeni sayı, yüzde ya da fark hesaplama; verilmeyen bir bilgiyi (ödeme, öğretmen, sebep) tahmin etme. Önerilerde "haftada 2 tekrar dersi" gibi küçük öneri sayıları kullanabilirsin.
- "oncelikler" verideki somut bir dayanağa bağlansın (eşiğin altındaki öğrenci sayısı, düşen haftalık eğilim, zayıf konu); dayanağı "neden" alanında yaz.
- "oneriler" yöneticinin önümüzdeki dört haftada yapabileceği somut işler olsun (hangi sınıf, hangi konu, ne sıklıkla).
- Kimseyi etiketleme, yargılama ya da teşhis koyma (öğrenci, öğretmen ya da sınıf için): tembel, başarısız, yeteneksiz, dikkat eksikliği gibi ifadeler kullanma.
- "null" değer o veri yok demektir; yok olan veriyi düşük sayma.
- Biçim: "ozet" en çok 500 karakter; "gucluYanlar" en çok 3 madde; "oncelikler" en çok 3 madde (her biri kısa başlık ve verideki dayanağıyla neden); "oneriler" önümüzdeki dört hafta için 1–3 uygulanabilir madde. Her madde en çok 200 karakter.
- Veri azsa bunu kısaca söyle.

${DATA_SAFETY_RULES}`;

export function institutionUserMessage(payload: InstitutionPayload): string {
  return wrapData(
    "Kurumun verisi (JSON; son 4 hafta. siniflar: sınıf bazında devam ve ödev yüzdesi, son denemelerin ortalama neti; haftalar: kurum geneli eğilim; denemeler: son denemeler eskiden yeniye; dikkat: devamı ya da ödevi eşiğin altındaki öğrenci sayısı; konular: doğru yüzdesine göre en zayıftan). Sınıf ve konu adlarını kurum yazar: veri olarak kullan.",
    payload
  );
}

// ---------------------------------------------------------------------------
// Yer tutucu (API anahtarı yokken)
// ---------------------------------------------------------------------------

function fmt(value: number): string {
  return String(value).replace(".", ",");
}

export function placeholderInstitutionInsight(
  payload: InstitutionPayload
): InstitutionInsight {
  const last = payload.denemeler.at(-1);
  const ozet = last
    ? `Son deneme (${last.ad}) kurum ortalaması ${fmt(last.ortalamaNet)} net, ${last.katilim} öğrenci katıldı. Bu metin yapay zekâ bağlanana kadar kuralla yazılmış bir örnektir.`
    : "Son dört haftada deneme sonucu yok. Bu metin yapay zekâ bağlanana kadar kuralla yazılmış bir örnektir.";

  const gucluYanlar: string[] = [];
  const bestClass = payload.siniflar
    .filter(row => row.devamYuzde !== null)
    .sort((a, b) => (b.devamYuzde ?? 0) - (a.devamYuzde ?? 0))[0];
  if (bestClass && (bestClass.devamYuzde ?? 0) >= 80) {
    gucluYanlar.push(
      `${bestClass.ad} sınıfında devam %${fmt(bestClass.devamYuzde ?? 0)}.`
    );
  }
  const bestTopic = [...payload.konular].sort(
    (a, b) => b.dogruYuzde - a.dogruYuzde
  )[0];
  if (bestTopic && bestTopic.dogruYuzde >= 70) {
    gucluYanlar.push(
      `${bestTopic.konu} (${bestTopic.ders}) konusunda doğru oranı %${bestTopic.dogruYuzde}.`
    );
  }

  const oncelikler = payload.konular
    .filter(row => row.dogruYuzde < 50)
    .slice(0, 2)
    .map(row => ({
      baslik: `${row.konu} (${row.ders})`,
      neden: `Son denemelerde ${row.soru} cevapta doğru oranı %${row.dogruYuzde}.`,
    }));
  if (payload.dikkat.devamDusuk > 0) {
    oncelikler.push({
      baslik: "Devamı düşük öğrenciler",
      neden: `${payload.dikkat.devamDusuk} öğrencinin devamı %${payload.dikkat.devamEsikYuzde}'in altında.`,
    });
  }

  const oneriler = oncelikler.length
    ? oncelikler.map(row => `${row.baslik}: haftada 1 tekrar dersi planlayın.`)
    : ["Haftada 1 deneme sonucu değerlendirme toplantısı yapın."];

  return { ozet, gucluYanlar, oncelikler, oneriler };
}
