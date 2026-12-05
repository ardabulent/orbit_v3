/**
 * Kaynak haritası (source map v3) çözücüsü — yeni bağımlılık eklememek için
 * elle (A3c-3, 2026-12-05). Yalnız gereken kadarı: "derlenmiş dosyada
 * satır:sütun → asıl dosya, satır, sütun, ad".
 *
 * Biçim: https://tc39.es/ecma426/ — `mappings` alanı satırlara `;`,
 * parçalara `,` ile bölünür; her parça Base64 VLQ ile kodlanmış 1, 4 ya da
 * 5 sayıdır ve bir öncekine göre farktır.
 */

const BASE64 =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const DEGER = new Map([...BASE64].map((harf, i) => [harf, i]));

/** Bir parçanın VLQ sayıları. */
export function vlqCoz(parca) {
  const sayilar = [];
  let deger = 0;
  let kaydirma = 0;
  for (const harf of parca) {
    const rakam = DEGER.get(harf);
    if (rakam === undefined) throw new Error(`VLQ'da geçersiz harf: ${harf}`);
    deger += (rakam & 31) << kaydirma;
    if (rakam & 32) {
      kaydirma += 5;
    } else {
      const negatif = deger & 1;
      deger >>>= 1;
      sayilar.push(negatif ? -deger : deger);
      deger = 0;
      kaydirma = 0;
    }
  }
  return sayilar;
}

/**
 * Haritayı satır satır parçalara açar. Her parça:
 * [üretilen sütun, kaynak no, kaynak satırı, kaynak sütunu, ad no?]
 * (satır ve sütunlar 0'dan başlar).
 */
export function haritayiAc(harita) {
  const satirlar = [];
  let kaynak = 0;
  let kaynakSatir = 0;
  let kaynakSutun = 0;
  let ad = 0;
  for (const satirMetni of harita.mappings.split(";")) {
    const parcalar = [];
    let sutun = 0;
    for (const parcaMetni of satirMetni.split(",")) {
      if (!parcaMetni) continue;
      const s = vlqCoz(parcaMetni);
      sutun += s[0];
      if (s.length >= 4) {
        kaynak += s[1];
        kaynakSatir += s[2];
        kaynakSutun += s[3];
        if (s.length >= 5) ad += s[4];
        parcalar.push([
          sutun,
          kaynak,
          kaynakSatir,
          kaynakSutun,
          s.length >= 5 ? ad : null,
        ]);
      }
    }
    satirlar.push(parcalar);
  }
  return satirlar;
}

/**
 * Derlenmiş dosyadaki konumu (kod izindeki gibi: satır 1'den, sütun 1'den)
 * asıl kaynağa çevirir. Bulamazsa null.
 */
export function konumuCoz(harita, acik, satir, sutun) {
  const parcalar = acik[satir - 1];
  if (!parcalar?.length) return null;
  const hedef = sutun - 1;
  let bulunan = null;
  for (const parca of parcalar) {
    if (parca[0] > hedef) break;
    bulunan = parca;
  }
  if (!bulunan) return null;
  return {
    kaynak: harita.sources[bulunan[1]] ?? "?",
    satir: bulunan[2] + 1,
    sutun: bulunan[3] + 1,
    ad: bulunan[4] === null ? null : (harita.names[bulunan[4]] ?? null),
  };
}

/** Kod izindeki "assets/index-ABC.js:1:52341" konumları. */
export function izdekiKonumlar(iz) {
  return [...iz.matchAll(/assets\/([\w.-]+\.js):(\d+):(\d+)/g)].map(e => ({
    dosya: e[1],
    satir: Number(e[2]),
    sutun: Number(e[3]),
  }));
}
