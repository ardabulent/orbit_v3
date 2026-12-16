// Yük testi profili (T2, 2026-12-13): örnek veri üreticisine beşinci bir
// kurum ekler. İlk müşterinin büyümüş hâli: 40 sınıf × 25 = 1000 öğrenci,
// 60 öğretmen; yoklama bir ders yılı (36 hafta), 30 deneme.
//
// Yalnız `ORBIT_TOHUM_PROFIL=yuk` verilince devreye girer. Verilmezse
// üretici bugünkü gibi dört küçük kurum kurar; demo sıfırlaması aynı veriyi
// üretir. Tarif: `ops/yuk/README.md`.

export const YUK_SINIF_SAYISI = 40;
// T3 ek test 3 (2026-12-16): `ORBIT_YUK_OLCEK=buyuk` ile 60 sınıf × 25 = 1500
// öğrenci, 90 öğretmen — hedeflenen büyük kurum. Veli öğrenci başına bir
// (kardeşler dışında): ~1500 veli, gerçekte beklenen ~1300'den ağır taraf.
export const YUK_BUYUK_SINIF_SAYISI = 60;
export const YUK_SINIF_BASI_OGRENCI = 25;
export const YUK_DENEME_SAYISI = 30;

const YKS_DERSLERI = [
  "Türkçe",
  "Matematik",
  "Geometri",
  "Fizik",
  "Kimya",
  "Biyoloji",
  "Tarih",
  "Coğrafya",
  "Felsefe",
  "Edebiyat",
];

/** `ORBIT_TOHUM_PROFIL` değeri: yalnız "yuk" tanınır, gerisi "normal". */
export function profilSec(ortam) {
  return ortam?.ORBIT_TOHUM_PROFIL === "yuk" ? "yuk" : "normal";
}

/** Yoklamanın geriye doğru kaç hafta kurulacağı. */
export function haftaSayisi(profil) {
  return profil === "yuk" ? 36 : 8;
}

/**
 * Geçmiş deneme günleri (bugüne göre gün farkı, eskiden yeniye). Normal
 * profil bugünkü altı günü aynen döndürür; yük profili ders yılına eşit
 * aralıkla 30 deneme yayar, sonuncusu 3 gün önce.
 */
export function denemeGunleri(profil) {
  if (profil !== "yuk") return [-52, -42, -31, -21, -10, -3];
  const ilk = -haftaSayisi("yuk") * 7 + 3;
  const son = -3;
  const aralik = (son - ilk) / (YUK_DENEME_SAYISI - 1);
  return Array.from({ length: YUK_DENEME_SAYISI }, (_, i) =>
    Math.round(ilk + i * aralik)
  );
}

/**
 * Beşinci kurum: tek şube, 60 öğretmen (her dersten altı), 40 sınıf.
 * `ORBIT_YUK_OLCEK=buyuk`: 90 öğretmen (her dersten dokuz), 60 sınıf.
 */
export function yukKurumu(ortam = process.env) {
  const buyuk = ortam?.ORBIT_YUK_OLCEK === "buyuk";
  const sinifSayisi = buyuk ? YUK_BUYUK_SINIF_SAYISI : YUK_SINIF_SAYISI;
  const ogretmen = [];
  for (let tur = 0; tur < (buyuk ? 9 : 6); tur++)
    ogretmen.push(...YKS_DERSLERI);
  return {
    kisaAd: "yuk-kurumu",
    ad: "Yük Testi Dershanesi",
    toplamOgrenci: sinifSayisi * YUK_SINIF_BASI_OGRENCI,
    sinifKapasitesi: 30,
    subeler: [
      {
        ad: "Merkez",
        tur: "yks",
        ogretmen,
        siniflar: Array.from(
          { length: sinifSayisi },
          (_, i) => `Y-${String(i + 1).padStart(2, "0")}`
        ),
      },
    ],
  };
}
