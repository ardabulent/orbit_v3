/**
 * PDF'ten düz metin (PR D, 2026-12-24, kurum sahibi onayı: "Metin + PDF,
 * tarayıcıda").
 *
 * Yeni yılın öğretim programı PDF olarak gelir. Dosya sunucuya ya da yapay
 * zekâya GÖNDERİLMEZ: bu modül tarayıcıda pdf.js ile metni çıkarır, yalnız
 * yöneticinin seçtiği sayfaların metni gider. pdf.js yalnız bu işlev çağrılınca yüklenir
 * (ayrı parça); uygulamanın açılışını ağırlaştırmaz. pdf.js 6 `eval`
 * kullanmaz (içerik güvenlik kuralı izin vermez); XFA formları ve PDF içindeki
 * betikler çalıştırılmaz, yalnız metin okunur.
 */

export const PDF_MAX_BYTES = 30 * 1024 * 1024;
export const PDF_MAX_PAGES = 400;

/** Sayfa aralığındaki metni birleştirir; aralık 1..sayfa sayısı içine çekilir. */
export function pagesText(pages: readonly string[], from: number, to: number) {
  if (pages.length === 0) return "";
  const start = Math.min(Math.max(1, Math.floor(from) || 1), pages.length);
  const end = Math.min(
    Math.max(start, Math.floor(to) || pages.length),
    pages.length
  );
  return pages
    .slice(start - 1, end)
    .join("\n\n")
    .trim();
}

/** pdf.js'in metin parçalarını satırlara dizer. */
export function joinTextItems(
  items: readonly { str?: string; hasEOL?: boolean }[]
): string {
  let text = "";
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    text += item.str;
    text += item.hasEOL ? "\n" : item.str.endsWith(" ") ? "" : " ";
  }
  return text.replace(/[ \t]+\n/g, "\n").trim();
}

/**
 * PDF'in her sayfasının metnini çıkarır (en çok `PDF_MAX_PAGES` sayfa).
 * Şifreli ya da bozuk dosya Türkçe hata verir.
 */
export async function extractPdfPages(file: File): Promise<string[]> {
  if (file.size > PDF_MAX_BYTES) {
    throw new Error("PDF en çok 30 MB olabilir.");
  }
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    enableXfa: false,
  });
  try {
    let document: Awaited<typeof task.promise>;
    try {
      document = await task.promise;
    } catch (error) {
      throw new Error(
        "PDF açılamadı. Dosya şifreli ya da bozuk olabilir; metni kopyalayıp yapıştırmayı deneyin.",
        { cause: error }
      );
    }
    const last = Math.min(document.numPages, PDF_MAX_PAGES);
    const pages: string[] = [];
    for (let number = 1; number <= last; number += 1) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      pages.push(
        joinTextItems(content.items as { str?: string; hasEOL?: boolean }[])
      );
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
