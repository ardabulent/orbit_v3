// Ödev eki örneği için küçük, geçerli bir PDF üretir (A2, 2026-12-05).
// Ayrı dosyada: `ortak.mjs` ortam değişkeni olmadan yüklenmez, bu dosya test
// edilebilsin diye ona bağlı değil.

/**
 * Tek sayfalık, geçerli bir PDF (ödev eki örneği). Yalnız ASCII: gömülü yazı
 * tipi olmadan Türkçe harf basılmaz; dosya adı Türkçe kalır.
 */
export function ornekPdf(satirlar) {
  const icerik = [
    "BT /F1 18 Tf 60 760 Td",
    ...satirlar.map(
      (s, i) => `${i ? "0 -28 Td " : ""}(${s.replace(/[()\\]/g, "")}) Tj`
    ),
    "ET",
  ].join("\n");
  const nesneler = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(icerik)} >>\nstream\n${icerik}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const konumlar = [];
  nesneler.forEach((n, i) => {
    konumlar.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${n}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${nesneler.length + 1}\n0000000000 65535 f \n`;
  for (const k of konumlar) pdf += `${String(k).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${nesneler.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
