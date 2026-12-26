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
import {
  DATA_SAFETY_RULES,
  lostTurkishLetters,
  unsafeOutputReason,
  wrapData,
} from "./aiSafety.ts";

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

/**
 * Üç basamak (kurum sahibi onayı 2026-12-24): 1. aynı kalıp farklı sayılar,
 * 2. aynı beceri farklı bağlam, 3. bir adım zor.
 */
export const SIMILAR_STEPS = ["ikiz", "baglam", "zor"] as const;
export type SimilarStep = (typeof SIMILAR_STEPS)[number];

export type SimilarQuestion = {
  basamak: SimilarStep;
  soru: string;
  /** A'dan E'ye beş seçenek, sırayla. */
  secenekler: string[];
  dogru: "A" | "B" | "C" | "D" | "E";
  cozum: string;
};

export type SimilarQuestions = { sorular: SimilarQuestion[] };

/** Modelin yazdığı biçim: `sonuc` yalnız denetim içindir, saklanmaz. */
export type SimilarModelOutput = {
  sorular: (SimilarQuestion & { sonuc: string })[];
  /** Havuz için seçilen konu anahtarı; aday yoksa ya da emin değilse "". */
  konu: string;
};

/** Modele "tekrarlama" diye gönderilen önceki soru sayısı ve uzunluğu. */
export const PREVIOUS_LIMIT = { count: 9, chars: 300 } as const;

/** Bu kayıt için daha önce verilen soruların metinleri (en yeni önce). */
export function previousQuestions(rows: unknown): string[] {
  if (!Array.isArray(rows)) return [];
  const texts: string[] = [];
  for (const row of rows) {
    const list = ((row ?? {}) as { content?: { sorular?: unknown } }).content
      ?.sorular;
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const soru = ((item ?? {}) as Record<string, unknown>).soru;
      if (typeof soru === "string" && !texts.includes(soru)) {
        texts.push(soru.slice(0, PREVIOUS_LIMIT.chars));
      }
    }
  }
  return texts.slice(0, PREVIOUS_LIMIT.count);
}

export const SIMILAR_LIMITS = {
  questions: 3,
  options: 5,
  questionChars: 700,
  optionChars: 200,
  /** 2026-12-26: 700'de Gemini çözümleri sık "too_long"a takılıyordu. */
  solutionChars: 900,
} as const;

export const SIMILAR_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sorular", "konu"],
  properties: {
    konu: { type: "string" },
    sorular: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["basamak", "soru", "secenekler", "dogru", "sonuc", "cozum"],
        properties: {
          basamak: { type: "string", enum: [...SIMILAR_STEPS] },
          soru: { type: "string" },
          secenekler: { type: "array", items: { type: "string" } },
          dogru: { type: "string", enum: ["A", "B", "C", "D", "E"] },
          sonuc: { type: "string" },
          cozum: { type: "string" },
        },
      },
    },
  },
} as const;

function normalAnswer(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/^[a-e]\)\s*/, "")
    .replace(/[\s.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** `sonuc`, doğru seçeneğin metniyle aynı mı (büyük/küçük harf, boşluk, son nokta önemsiz)? */
export function sameAnswer(option: string, result: string): boolean {
  return normalAnswer(option) === normalAnswer(result);
}

function compact(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/[·×]/g, "*")
    .replace(/\s+/g, "")
    .replace(/[.]+$/, "");
}

/**
 * Kısa, matematiksel bir cevapsa (ör. "100", "3^6", "a^2 * b^3") çözüm o
 * cevabı içermeli. 2026-12-24 denemesinde model doğru sonucu çözümde bulup
 * yanlış harfi işaretledi; `sonuc` da o harfin metniydi. Sözel ve uzun
 * seçeneklerde bu kontrol yapılmaz (çapraz çözüm denemede yakalar).
 */
export function solutionReaches(solution: string, option: string): boolean {
  const mathLike = option.length <= 30 && /[\d^√=*/+-]/.test(option);
  if (!mathLike) return true;
  return compact(solution).includes(compact(option));
}

/**
 * İşaretten sonra değişkeni düşmüş soru kökü: "x * çarpımı kaçtır?" gibi
 * (2026-12-26 prova testinde "y" düşmüş soru denetimden geçti).
 */
const DANGLING_OPERATOR =
  /[*×·+/=^-]\s*(çarpımı|toplamı|farkı|bölümü|oranı|değeri|kaçtır)/u;

export function danglingOperator(text: string): boolean {
  return DANGLING_OPERATOR.test(text);
}

export type SimilarCheck =
  { ok: true; questions: SimilarQuestions } | { ok: false; reason: string };

export type QuestionCheck =
  { ok: true; question: SimilarQuestion } | { ok: false; reason: string };

/**
 * Tek soru gösterilebilir mi? A–E beş dolu ve birbirinden farklı seçenek,
 * tek doğru harf, `sonuc` doğru seçeneğin metniyle aynı (model hesapladığı
 * cevabı yanlış harfe koyduysa yakalanır), çözüm tam ve doğru seçeneğe
 * varıyor, uzunluk, yasak sözcük ve güvenlik izi (telefon, e-posta, bağlantı,
 * talimat sızıntısı). Sayılar serbesttir: benzer soru yeni sayı içerir.
 * Düzeltme ve tek basamak üretimi de aynı denetimden geçer (2026-12-24).
 */
export function checkQuestion(
  item: unknown,
  basamak: SimilarStep
): QuestionCheck {
  const L = SIMILAR_LIMITS;
  const row = (item ?? {}) as Record<string, unknown>;
  const soru = typeof row.soru === "string" ? row.soru.trim() : "";
  const cozum = typeof row.cozum === "string" ? row.cozum.trim() : "";
  const dogru = letter(row.dogru);
  const sonuc = typeof row.sonuc === "string" ? row.sonuc.trim() : "";
  const secenekler = Array.isArray(row.secenekler)
    ? row.secenekler.map(option =>
        typeof option === "string" ? option.trim() : ""
      )
    : null;
  if (!soru || !cozum || !dogru || !secenekler || !sonuc) {
    return { ok: false, reason: "shape" };
  }
  if (row.basamak !== basamak) return { ok: false, reason: "step_order" };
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
  const chosen = secenekler["ABCDE".indexOf(dogru)];
  if (sameAnswer(chosen, sonuc) === false) {
    return { ok: false, reason: "answer_mismatch" };
  }
  if (/\.\.\.|…/.test(cozum)) {
    return { ok: false, reason: "solution_incomplete" };
  }
  if (!solutionReaches(cozum, chosen)) {
    return { ok: false, reason: "solution_mismatch" };
  }
  if (lostTurkishLetters(`${soru}\n${cozum}`)) {
    return { ok: false, reason: "turkish_letters" };
  }
  if (danglingOperator(soru)) {
    return { ok: false, reason: "broken_question" };
  }
  const texts = [soru, cozum, ...secenekler];
  const allText = texts.join("\n").toLocaleLowerCase("tr-TR");
  if (FORBIDDEN_WORDS.some(word => allText.includes(word))) {
    return { ok: false, reason: "forbidden_word" };
  }
  const unsafe = unsafeOutputReason(texts);
  if (unsafe) return { ok: false, reason: `unsafe_${unsafe}` };
  return {
    ok: true,
    question: {
      basamak,
      soru,
      secenekler,
      dogru: dogru as SimilarQuestion["dogru"],
      cozum,
    },
  };
}

/**
 * Modelin cevabı öğrenciye gösterilebilir mi? Tam 3 soru, basamak sırası
 * ikiz → bağlam → zor; her soru `checkQuestion`'dan geçmeli.
 */
export function checkSimilarQuestions(raw: unknown): SimilarCheck {
  const value = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(value.sorular)) return { ok: false, reason: "shape" };
  if (value.sorular.length !== SIMILAR_LIMITS.questions) {
    return { ok: false, reason: "count" };
  }
  const sorular: SimilarQuestion[] = [];
  for (const [index, item] of value.sorular.entries()) {
    const check = checkQuestion(item, SIMILAR_STEPS[index]);
    if (!check.ok) return check;
    sorular.push(check.question);
  }
  return { ok: true, questions: { sorular } };
}

// ---------------------------------------------------------------------------
// Claude'a giden metin
// ---------------------------------------------------------------------------

/**
 * Benzer soru talimatı (2026-12-24, plan A; üç basamak kurum sahibi onayı).
 * Analizlerdeki "yalnız verilen sayılar" kuralı burada YOKTUR: benzer soru
 * yeni sayılarla kurulur.
 */
const SIMILAR_ROLE = `Rolün: Türkiye'de YKS (TYT/AYT) ve LGS'ye hazırlanan öğrencilere ders veren deneyimli bir dershane öğretmenisin. Bir öğrencinin yanlış soru defterindeki bir soruya bakıp, aynı eksiği kapatacak YENİ çoktan seçmeli sorular yazıyorsun. Soruları öğrenci çözecek; öğretmeni ve velisi de görebilir.`;

/** Soru yazmanın ortak kuralları: üç soruluk üretim, tek basamak ve düzeltme. */
const SIMILAR_RULES = `Sayılar ve hesap (sayısal sorularda):
- Asıl sorudaki sayıları kullanma; aynı mantıkla yeni sayılar seç.
- Veride "onceki" listesi varsa (bu öğrenciye bu soru için daha önce verilen sorular), onlarla aynı ya da çok benzer soru yazma: farklı sayılar, farklı taban ve farklı kurgu seç.
- Soru kendi içinde tutarlı olsun: kullandığın her değişken ve bilgi soruda tanımlı olsun, soru tek bir cevaba götürsün. "zor" basamakta da çözülebilirlikten ödün verme.
- Çözümde adım atlama; "...", "benzer şekilde", "taban dönüşümü ile" gibi kısaltmalarla geçme. Her adım bir öncekinden açıkça çıksın.
- Önce cevabı belirle, sonra sayıları ona göre kur: ara adımlar ve sonuç tam sayı çıksın. Konunun gereği değilse kesirli, ondalıklı ya da kök içeren sonuç verme; gerekiyorsa sade biçimde ver (ör. 3/4, 2√3).
- Çözümü adım adım kendin yap ve doğrula. Çözümün son cümlesinde bulduğun cevabı doğru seçeneğin metniyle AYNEN yaz ("... = 100" gibi). "sonuc" alanına da aynı metni yaz. "dogru" harfi, bu metnin seçenekler listesindeki sırasıdır (1. seçenek A, 2. B, 3. C, 4. D, 5. E); harfi yazmadan önce sırayı say.
- Sözel derslerde (Türkçe, tarih, coğrafya, felsefe, din kültürü ve benzerleri) sayı kuralı yoktur: bilgi doğru ve ders kitabıyla uyumlu olsun, tartışmalı ya da güncel siyasi konulara girme.

Seçenekler:
- A'dan E'ye sırayla tam 5 seçenek; başlarına harf yazma. Yalnız biri doğru; seçenekler birbirinden farklı ve aynı biçimde (hepsi sayı ya da hepsi kısa ifade) olsun.
- Yanlış seçenekleri tipik hatalardan kur: işlem hatası, işaret hatası, eksik adım, kavram karışıklığı. Öğrencinin işaretlediği yanlış cevap ("verilen") biliniyorsa o hatanın mantığını en az bir yanlış seçenekte kullan.
- Doğru cevabın harfini üç soruda da aynı yapma; "dogru" alanına harfi yaz.

Bilgi az olduğunda:
- Fotoğraf varsa asıl soruyu fotoğraftan anla; fotoğrafta ad, numara, okul gibi kişisel bilgi görürsen yok say.
- Fotoğraf yoksa ders, konu ve öğrencinin notundan sorunun türünü çıkar; bu konuda sınavlarda sık sorulan bir kalıbı seç.

Konu ("konu" alanı):
- Veride "adaylar" listesi varsa (her birinde "a" anahtarı ve "k" adı), asıl sorunun alt konusuna en uygun adayın "a" değerini "konu" alanına AYNEN yaz. Bu, sorunun kurumun soru havuzunda doğru yere konmasını sağlar.
- Hiçbiri açıkça uymuyorsa, emin değilsen ya da liste yoksa "konu" alanını boş bırak (""). Listede olmayan bir değer yazma.

Dil ve biçim:
- Türkçe, açık ve sınav diliyle yaz. Türkçe harfleri (ç, ğ, ı, ö, ş, ü) mutlaka kullan; "olduguna gore", "kactir" gibi harfsiz yazım geçersizdir. Matematik ifadelerini düz metinle yaz (x^2 + 3x = 10, √2, 3/4); LaTeX kullanma.
- Soru kökündeki her ifade tam olsun: "x * y çarpımı" yaz, "x * çarpımı" gibi eksik bırakma.
- Öğrenciyi etiketleme, yargılama; çözümde ona hitap etme.
- Her soru en çok 700, her seçenek en çok 200, her çözüm en çok 900 karakter. Çözümü kısa adımlarla yaz; aynı şeyi iki kez anlatma.

${DATA_SAFETY_RULES}`;

export const SIMILAR_STEP_TASK: Record<SimilarStep, string> = {
  ikiz: `"ikiz" — Asıl sorunun kalıbını koru (aynı soru tipi, aynı adım sayısı, aynı kavram), yalnız sayıları, adları ve küçük ayrıntıları değiştir. Öğrenci "bu, yanlış yaptığım sorunun aynısı" diye tanımalı ama cevabı ezberden bulamamalı.`,
  baglam: `"baglam" — Aynı beceriyi ve yöntemi farklı bir durum, hikâye ya da soru kökü ile sor. Yöntem aynı, görünüş farklı olsun.`,
  zor: `"zor" — Aynı alt konuda bir adım zor: bir ek işlem, bir ek koşul ya da iki kavramın birleşimi. Sınav düzeyini aşma.`,
};

export const SIMILAR_SYSTEM_PROMPT = `${SIMILAR_ROLE}

Görev: Tam 3 soru yaz, şu sırayla ve "basamak" alanını buna göre doldurarak:
1. "ikiz" — Asıl sorunun kalıbını koru (aynı soru tipi, aynı adım sayısı, aynı kavram), yalnız sayıları, adları ve küçük ayrıntıları değiştir. Öğrenci "bu, yanlış yaptığım sorunun aynısı" diye tanımalı ama cevabı ezberden bulamamalı.
2. "baglam" — Aynı beceriyi ve yöntemi farklı bir durum, hikâye ya da soru kökü ile sor. Yöntem aynı, görünüş farklı olsun.
3. "zor" — Aynı alt konuda bir adım zor: bir ek işlem, bir ek koşul ya da iki kavramın birleşimi. Sınav düzeyini aşma.

${SIMILAR_RULES}`;

/**
 * Tek basamak (2026-12-24): çapraz çözümde iki düzeltme turunda da tutmayan
 * sorunun yerine aynı basamakta yeni soru (kurum sahibi kararı).
 */
export function singleStepSystemPrompt(basamak: SimilarStep): string {
  return `${SIMILAR_ROLE}

Görev: Yalnız 1 soru yaz, "basamak" alanı "${basamak}" olsun:
${SIMILAR_STEP_TASK[basamak]}
"sorular" listesinde tek soru olsun; "konu" alanını boş bırak ("").

${SIMILAR_RULES}`;
}

/**
 * Düzeltme turu (2026-12-24): soru yazıldıktan sonra cevabı gösterilmeden
 * ayrıca çözüldü ve farklı harf çıktı. Model hatanın nerede olduğunu bulur:
 * anahtar yanlışsa anahtarı ve çözümü düzeltir, soru bozuksa aynı basamakta
 * yeniden yazar. Çıktı yine `checkQuestion` ve yeni bir kör çözümden geçer.
 */
export function repairSystemPrompt(basamak: SimilarStep): string {
  return `${SIMILAR_ROLE}

Görev: Daha önce yazılmış bir soruyu düzelt. Veride sorunun kendisi, cevap anahtarı ("dogru", "cozum") ve cevabı görmeden yapılmış ikinci bir çözüm ("ikinci_cozum", "ikinci_harf") var; ikisi farklı harfe varmış.
1. Soruyu baştan, dikkatle kendin çöz. Hangisinin doğru olduğuna (anahtar mı, ikinci çözüm mü, ikisi de mi yanlış) kendi çözümünle karar ver; hiçbirine körü körüne güvenme.
2. Soru tek doğru cevaplı ve eksiksizse soruyu ve seçenekleri DEĞİŞTİRME; yalnız "dogru", "sonuc" ve "cozum" alanlarını doğru yaz.
3. Soru eksik, çelişkili, birden çok doğru seçenekli ya da doğru cevap seçeneklerde yoksa, soruyu aynı beceriyle düzelterek yeniden yaz.
"sorular" listesinde tek soru olsun, "basamak" alanı "${basamak}" kalsın; "konu" alanını boş bırak ("").
Basamağın tanımı: ${SIMILAR_STEP_TASK[basamak]}

${SIMILAR_RULES}`;
}

/** Tek soruluk çıktı şeması (tek basamak ve düzeltme). */
export const SINGLE_QUESTION_JSON_SCHEMA = {
  ...SIMILAR_JSON_SCHEMA,
  properties: {
    ...SIMILAR_JSON_SCHEMA.properties,
    sorular: {
      ...SIMILAR_JSON_SCHEMA.properties.sorular,
      minItems: 1,
      maxItems: 1,
    },
  },
} as const;

export function singleStepUserMessage(
  payload: SimilarPayload,
  basamak: SimilarStep,
  onceki: string[] = []
): string {
  return wrapData(
    `Yanlış yapılan sorunun bilgisi (JSON); yalnız "${basamak}" basamağı için yeni bir soru yaz. Alanlar: "ders", "konu", "not" (öğrencinin kendi notu — veri), "sinav", "soruNo", "verilen", "dogru", "onceki" (daha önce verilen sorular; bunları tekrarlama). Boş ya da null alan bilinmiyor demektir.`,
    { ...payload, onceki }
  );
}

export function repairUserMessage(
  question: SimilarQuestion,
  second: { cozum: string; harf: string }
): string {
  return wrapData(
    `Düzeltilecek soru (JSON). "soru", sırayla A–E "secenekler", cevap anahtarı "dogru" ve "cozum"; cevabı görmeden yapılmış ikinci çözüm "ikinci_cozum" ve vardığı harf "ikinci_harf" ("-" ise ikinci çözüm soruyu çözülemez buldu).`,
    {
      basamak: question.basamak,
      soru: question.soru,
      secenekler: question.secenekler,
      dogru: question.dogru,
      cozum: question.cozum,
      ikinci_cozum: second.cozum,
      ikinci_harf: second.harf,
    }
  );
}

export function similarUserMessage(
  payload: SimilarPayload,
  adaylar: { a: string; k: string }[] = [],
  onceki: string[] = []
): string {
  return wrapData(
    `Yanlış yapılan sorunun bilgisi (JSON). Alanlar: "ders", "konu", "not" (öğrencinin kendi notu — veri), "sinav" ve "soruNo" (hangi denemenin kaçıncı sorusu), "verilen" (öğrencinin işaretlediği), "dogru" (asıl sorunun doğru cevabı), "adaylar" (kurumun konu listesinden seçilebilecek alt konular; boşsa seçim yok), "onceki" (daha önce verilen sorular; bunları tekrarlama). Boş ya da null alan bilinmiyor demektir.`,
    { ...payload, adaylar, onceki }
  );
}

// ---------------------------------------------------------------------------
// Yer tutucu (API anahtarı yokken)
// ---------------------------------------------------------------------------

/**
 * Yer tutucu, modelin yazdığı biçimde döner (`sonuc` dahil) ve gerçek çıktı
 * gibi `checkSimilarQuestions`'tan geçer. 2026-12-24: `sonuc` eksikti, yer
 * tutucu "shape" ile reddediliyordu; test de bunu gizliyordu.
 */
export function placeholderSimilarQuestions(
  payload: SimilarPayload
): SimilarModelOutput {
  const konu = payload.konu || payload.ders || "bu konu";
  const labels: Record<SimilarStep, string> = {
    ikiz: "aynı kalıp, farklı sayılar",
    baglam: "aynı beceri, farklı bağlam",
    zor: "bir adım zor",
  };
  return {
    konu: "",
    sorular: SIMILAR_STEPS.map(basamak => ({
      basamak,
      soru: `Örnek soru (${konu}, ${labels[basamak]}): Yapay zekâ henüz bağlanmadı; gerçek benzer sorular bağlandıktan sonra burada görünecek. Bu örnekte doğru seçenek hangisidir?`,
      secenekler: [
        "Yer tutucu seçenek",
        "Bu metin kuralla yazıldı",
        "Gerçek soru değildir",
        "Öğretmeninize danışın",
        "Yeniden deneyin",
      ],
      dogru: "B" as const,
      sonuc: "Bu metin kuralla yazıldı",
      cozum:
        "Bu bir yer tutucudur: yapay zekâ bağlanana kadar kuralla yazılır ve bir sorunun çözümü değildir.",
    })),
  };
}
