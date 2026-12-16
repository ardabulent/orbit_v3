/**
 * Sayfalı okuma (2026-10-05, kapsamlı analiz turu 2. madde).
 *
 * Öğrenci, veli, ödeme ve ödev listeleri tek sorguda 100 satırla
 * sınırlıydı: 300 öğrencili bir kurumda listeler eksik görünüyor, öğrenci
 * listesine dayanan seçim kutuları da aynı 100'de kalıyordu. Bu yardımcı
 * aynı sorguyu sayfa sayfa (`range`) çeker, toplam tavana kadar.
 *
 * Kurallar:
 *  - Sayfa boyu sunucu tavanının (`POSTGREST_MAX_ROWS`, 1000) ALTINDA:
 *    eşit olsaydı ve tavan bir gün düşürülseydi her sayfa eksik gelir, döngü
 *    onu "son sayfa" sanıp sessizce dururdu. Kapı: `postgrestLimits.test.ts`.
 *  - Çağıranın sıralaması `id` gibi tekil bir sütunla bitmeli; aksi halde
 *    eşit sıralı satırlar sayfalar arasında kayıp bir satır iki kez, bir
 *    başkası hiç gelmeyebilir.
 *  - `truncated`: toplam tavana ulaşıldı (kesildiği söylenmeden liste
 *    kesilmez — `DECISION_LOG`).
 */

export const READ_PAGE_SIZE = 500;

/**
 * Sınav başına satır tavanı (F1): 2.000 öğrenci × 8 bölüm = 16.000 satır.
 * Aşılırsa liste kesik gösterilmez, hata verilir.
 */
export const EXAM_ROW_TOTAL_CAP = 20000;

/**
 * Kurum çapı liste fonksiyonlarının tavanı (F1): hesaplar, üyeler, takip.
 * Not: fonksiyon her sayfada baştan çalışır (takip ~1,4 sn × sayfa); ağır
 * olanlar için sunucuda sayfalama ayrı iş (F1b).
 */
export const RPC_ROW_TOTAL_CAP = 20000;

export type PagedRead<T> = { rows: T[]; truncated: boolean };

/** Sayfa okuma hatası; özgün hata `cause`'da, çağıran onu çevirir. */
export class PagedReadError extends Error {
  constructor(public readonly cause: unknown) {
    super("Sayfalı okuma başarısız");
  }
}

export async function readAllPages<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: unknown }>,
  totalCap: number
): Promise<PagedRead<T>> {
  const rows: T[] = [];
  while (rows.length < totalCap) {
    const from = rows.length;
    const to = Math.min(from + READ_PAGE_SIZE, totalCap) - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) throw new PagedReadError(error);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < to - from + 1) break;
  }
  return { rows, truncated: rows.length >= totalCap };
}

/**
 * Kimlik listesini parçalara bölerek okuma (F1, 2026-12-16, T3 bulgusu U10).
 *
 * 1.500 öğrencili kurumda öğrenci listesi bütün kimlikleri TEK çağrıyla
 * istiyordu (devam yüzdesi, son puan, ödeme durumu, ödev oranı): sunucu
 * 1.000 satırda kesti, 620 öğrencinin sütunları boş kaldı. `.in()` ile
 * yapılan okumalarda ise ~3.000 kimlik ~110 KB adres demek; başlık sınırını
 * aşar. Bu yardımcı listeyi parçalara bölüp sırayla okur, satırları birleştirir.
 *
 * Kurallar:
 *  - Parça başına dönen satır sayısı parça boyunu aşmamalı (kimlik başına en
 *    çok bir satır dönen okumalar için) — parça boyu tavanın ALTINDA.
 *  - `.in()` adres içinde gider: orada `IN_URL_CHUNK_SIZE` kullanılır.
 *  - Bir parça hata verirse okuma hata verir (yarım liste tam sanılmaz, K-04).
 */
export const ID_CHUNK_SIZE = 500;
export const IN_URL_CHUNK_SIZE = 150;

export async function readInIdChunks<T>(
  ids: readonly string[],
  fetchChunk: (
    chunk: string[]
  ) => PromiseLike<{ data: unknown[] | null; error: unknown }>,
  chunkSize: number = ID_CHUNK_SIZE
): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    const { data, error } = await fetchChunk(ids.slice(i, i + chunkSize));
    if (error) throw new PagedReadError(error);
    rows.push(...((data ?? []) as T[]));
  }
  return rows;
}
