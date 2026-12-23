/**
 * Sunucudan dönen başarısız yanıtı tek satırlık bir sebebe çevirir
 * (A3c-3, 2026-12-05).
 *
 * Yalnız şunlar kaydedilir: işlemin adı (tablo, fonksiyon ya da sunucu
 * fonksiyonu), HTTP durumu ve sunucunun hata kodu. İsteğin içeriği, sorgu
 * dizgesi ve kimlikler yazılmaz; işlemin adı adresin YOLUNDAN çıkarılır ve
 * dosya deposunda yalnız kova adı kalır. Mesajda değişen parça olmadığı için
 * aynı hata hep aynı metni üretir: tarayıcıdaki tekrar süzgeci ve sunucudaki
 * gruplama doğrudan çalışır.
 *
 * Saf işlevler; Supabase istemcisine bağlı değil (`serverFailure.test.ts`).
 */

export type ServerFailure = {
  /** "rpc/save_homework", "tablo/students", "fonksiyon/create-member" … */
  operation: string;
  method: string;
  /** Yanıt geldiyse HTTP durumu; ağ hatası ya da süre aşımında null. */
  status: number | null;
  /** Sunucunun hata kodu (PostgREST/Postgres "42501", oturum "invalid_grant" …). */
  code: string | null;
  /** Yanıt gelmediyse: "ag" (bağlantı) ya da "sure" (süre aşımı). */
  transport: "ag" | "sure" | null;
};

/** Hata kodlarının Türkçe karşılığı: panelde ve e-postada okunur olsun diye. */
const CODE_MEANINGS: Record<string, string> = {
  "42501": "yetki yok",
  "42P01": "tablo yok",
  "42883": "fonksiyon yok",
  "42703": "sütun yok",
  "57014": "sorgu süre sınırı",
  "23503": "bağlı kayıt yok ya da silinemez",
  "23502": "zorunlu alan boş",
  "23514": "kurala uymayan değer",
  "22P02": "geçersiz değer biçimi",
  PGRST116: "beklenen tek kayıt yok",
  PGRST202: "fonksiyon bulunamadı",
  PGRST204: "sütun bulunamadı",
  PGRST301: "oturum jetonu geçersiz",
  PGRST000: "veritabanına bağlanılamadı",
  PGRST003: "bağlantı havuzu dolu",
};

/**
 * Adresin yolundan işlemin adı. Bilinmeyen bir yol "diğer" olur: yanlış
 * eşleşmeyle kimlik içeren bir parçanın mesaja girmesindense ad kaybolsun.
 */
export function operationOf(url: string): string {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return "diğer";
  }
  const parca = (onek: string) =>
    pathname.startsWith(onek) ? pathname.slice(onek.length).split("/") : null;

  const rest = parca("/rest/v1/");
  if (rest) {
    if (rest[0] === "rpc" && rest[1]) return `rpc/${rest[1]}`;
    if (rest[0]) return `tablo/${rest[0]}`;
  }
  const fonksiyon = parca("/functions/v1/");
  if (fonksiyon?.[0]) return `fonksiyon/${fonksiyon[0]}`;
  const depo = parca("/storage/v1/");
  if (depo) {
    // /storage/v1/object/<kova>/<yol…> — yol öğrenci ve dosya kimliği taşır.
    const kova = depo[0] === "object" && depo[1] === "sign" ? depo[2] : depo[1];
    return kova ? `depo/${kova}` : "depo";
  }
  const oturum = parca("/auth/v1/");
  if (oturum?.[0]) return `oturum/${oturum[0]}`;
  return "diğer";
}

/**
 * Kullanıcının kendi hatası ya da olağan akış; sistemin bozuk olduğunu
 * göstermez, yazılmaz (kurum sahibi kararı, 2026-12-05):
 *   - oturum uçlarının 4xx yanıtları: yanlış şifre, süresi dolmuş oturum
 *   - 23505: aynı kaydı ikinci kez ekleme
 *   - P0001: uygulamanın kendi kural mesajı ("bu sınav kapalı" gibi)
 *   - hata kaydının kendisi: döngüye girmesin
 *   - yanıt süresi paketi (2026-12-23): ölçüm en iyi çabadır; düşmesi
 *     kullanıcının işini bozmaz, kaydı ölçümün gürültüsüyle doldurmasın
 *   - oturumsuz sunucu fonksiyonlarının 4xx yanıtları (2026-12-07, U5b):
 *     yanlış başvuru kodu, yanlış ilk giriş kodu, kapalı form, deneme
 *     sınırı — ziyaretçinin girdisi, arıza değil. 5xx yine yazılır.
 * İptal edilen istekler (sayfadan ayrılma) ve çevrimdışılık buraya hiç
 * gelmez; gözcü onları baştan ayıklar.
 */
const PUBLIC_FUNCTIONS = new Set([
  "fonksiyon/form-public",
  "fonksiyon/first-login",
]);

export function isExpectedFailure(failure: ServerFailure): boolean {
  if (
    failure.operation === "rpc/report_client_error" ||
    failure.operation === "rpc/report_request_latency"
  ) {
    return true;
  }
  if (
    PUBLIC_FUNCTIONS.has(failure.operation) &&
    failure.status !== null &&
    failure.status >= 400 &&
    failure.status < 500
  ) {
    return true;
  }
  if (
    failure.operation.startsWith("oturum/") &&
    failure.status !== null &&
    failure.status >= 400 &&
    failure.status < 500
  ) {
    return true;
  }
  return failure.code === "23505" || failure.code === "P0001";
}

/** "Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)" */
export function describeFailure(failure: ServerFailure): string {
  const parcalar = ["Sunucu", failure.operation];
  if (failure.transport === "sure") parcalar.push("süre aşımı");
  else if (failure.transport === "ag") parcalar.push("bağlantı kurulamadı");
  if (failure.status !== null) parcalar.push(`HTTP ${failure.status}`);
  if (failure.code) {
    const anlam = CODE_MEANINGS[failure.code];
    parcalar.push(anlam ? `${failure.code} (${anlam})` : failure.code);
  }
  return parcalar.join(" · ");
}

/** Yanıt gövdesinden hata kodu; okunamazsa null. Gövde kaydedilmez. */
export function codeFromBody(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const kayit = body as Record<string, unknown>;
  for (const anahtar of ["code", "error_code", "error"]) {
    const deger = kayit[anahtar];
    // Yalnız kod biçimindeki değerler: serbest metin (kişisel veri taşıyabilir)
    // mesaja girmesin.
    if (typeof deger === "string" && /^[A-Za-z0-9_]{2,40}$/.test(deger)) {
      return deger;
    }
    if (typeof deger === "number" && Number.isFinite(deger)) {
      return String(deger);
    }
  }
  return null;
}
