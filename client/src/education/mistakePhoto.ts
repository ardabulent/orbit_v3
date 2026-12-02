/**
 * Yanlış defteri fotoğrafının tarayıcıda küçültülmesi (ana plan 4.21 B,
 * 2026-12-03). Kurum sahibinin kararı: fotoğraf sıkıştırılmış ve sınırlı.
 * Hedef ~300 KB JPG; depo 512 KB üstünü ve JPG dışını zaten reddeder
 * (göç 20261208000000). Telefon fotoğrafı 3–5 MB gelir; küçültülmeden
 * yüklenseydi ücretsiz planın 1 GB'ı birkaç yüz soruyla dolardı.
 */

export const PHOTO_TARGET_BYTES = 300 * 1024;
export const PHOTO_HARD_LIMIT_BYTES = 512 * 1024;
/** Uzun kenar; soru metni bu boyutta okunur kalır. */
export const PHOTO_MAX_EDGE = 1600;
const QUALITIES = [0.82, 0.72, 0.62, 0.52, 0.42];

/** En-boy oranını koruyarak uzun kenarı `maxEdge`e indirir; büyütmez. */
export function scaledSize(
  width: number,
  height: number,
  maxEdge: number
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const ratio = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function photoProblem(file: {
  type: string;
  size: number;
}): string | null {
  if (!file.type.startsWith("image/"))
    return "Yalnız fotoğraf eklenebilir (JPG, PNG, HEIC gibi).";
  if (file.size === 0) return "Dosya boş görünüyor.";
  // Çok büyük dosya belleği zorlar; telefon fotoğrafı bunun çok altındadır.
  if (file.size > 25 * 1024 * 1024) return "Fotoğraf 25 MB'tan büyük.";
  return null;
}

function toBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Fotoğrafı JPG'ye çevirip küçültür. Önce kaliteyi, olmazsa boyutu düşürür.
 * Hedefe inemezse Türkçe bir hata fırlatır (sessizce büyük dosya yüklenmez).
 */
export async function compressPhoto(file: File): Promise<Blob> {
  const problem = photoProblem(file);
  if (problem) throw new Error(problem);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(
      "Fotoğraf açılamadı. Tarayıcınız bu biçimi okuyamıyor olabilir; JPG ya da PNG deneyin."
    );
  }
  try {
    let edge = PHOTO_MAX_EDGE;
    for (let round = 0; round < 3; round++) {
      const size = scaledSize(bitmap.width, bitmap.height, edge);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Fotoğraf işlenemedi.");
      // Saydam PNG'de arka plan siyah çıkmasın.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      for (const quality of QUALITIES) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= PHOTO_TARGET_BYTES) return blob;
      }
      edge = Math.round(edge * 0.75);
    }
  } finally {
    bitmap.close();
  }
  throw new Error(
    "Fotoğraf yeterince küçültülemedi; daha yakından ve sade çekmeyi deneyin."
  );
}
