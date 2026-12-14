// T2 yük testi: ölçümleri başarı ölçütüyle karşılaştıran yan etkisiz
// kurallar (tasarım §6). `ozet.mjs` ve testler kullanır.

/** 700 kişideki başarı ölçütü. */
export const OLCUTLER = [
  {
    ad: "Okuma p95",
    kaynak: "k6",
    metrik: "okuma_suresi",
    alan: "p(95)",
    sinir: 800,
    birim: "ms",
  },
  {
    ad: "Yazma p95",
    kaynak: "k6",
    metrik: "yazma_suresi",
    alan: "p(95)",
    sinir: 1500,
    birim: "ms",
  },
  {
    ad: "Giriş p95",
    kaynak: "k6",
    metrik: "giris_suresi",
    alan: "p(95)",
    sinir: 3000,
    birim: "ms",
  },
  {
    ad: "Hata oranı",
    kaynak: "k6",
    metrik: "hata_orani",
    alan: "value",
    sinir: 0.005,
    birim: "oran",
  },
  {
    ad: "Canlı yayın p95",
    kaynak: "k6",
    metrik: "yayin_ulasma",
    alan: "p(95)",
    sinir: 3000,
    birim: "ms",
  },
  {
    ad: "İşlemci (ortalama)",
    kaynak: "sunucu",
    alan: "islemci_ort",
    sinir: 70,
    birim: "%",
  },
];

/**
 * k6 `--summary-export` çıktısı ve `olc.sh` sunucu özeti → satır satır
 * sonuç. Ölçülmeyen ölçüt (senaryo o metriği üretmediyse) "ölçülmedi"
 * olur ve geçti sayılmaz; değerlendirmeye girmez.
 */
export function degerlendir(k6Ozet, sunucu) {
  return OLCUTLER.map(o => {
    const deger =
      o.kaynak === "k6"
        ? k6Ozet?.metrics?.[o.metrik]?.[o.alan]
        : sunucu?.[o.alan];
    if (typeof deger !== "number" || Number.isNaN(deger)) {
      return {
        olcut: o.ad,
        deger: null,
        sinir: o.sinir,
        birim: o.birim,
        durum: "ölçülmedi",
      };
    }
    return {
      olcut: o.ad,
      deger,
      sinir: o.sinir,
      birim: o.birim,
      durum: deger < o.sinir ? "geçti" : "kaldı",
    };
  });
}

/** Bir senaryonun toplu hükmü: ölçülen her ölçüt geçtiyse "geçti". */
export function hukum(satirlar) {
  const olculen = satirlar.filter(s => s.durum !== "ölçülmedi");
  if (olculen.length === 0) return "ölçülmedi";
  return olculen.every(s => s.durum === "geçti") ? "geçti" : "kaldı";
}

/**
 * Merdivenin sabit basamak pencereleri (saniye, testin başından). Her
 * basamak önce `rampaSn` boyunca yükselir, sonra `basamakSn` sabit kalır;
 * ölçüm yalnız sabit kısımdan alınır.
 */
export function basamakPencereleri(kisiler, basamakSn = 300, rampaSn = 60) {
  return kisiler.map((kisi, n) => {
    const bas = (n + 1) * rampaSn + n * basamakSn;
    return { kisi, bas, bit: bas + basamakSn };
  });
}

/** Sıralı dizide yüzdelik (en yakın sıra yöntemi). */
export function yuzdelik(degerler, p) {
  if (degerler.length === 0) return null;
  const sirali = [...degerler].sort((a, b) => a - b);
  const sira = Math.min(
    sirali.length - 1,
    Math.max(0, Math.ceil((p / 100) * sirali.length) - 1)
  );
  return sirali[sira];
}

/**
 * Dirsek: geçtiği son basamak ve ilk kaldığı basamak. `basamaklar`
 * [{kisi, okumaP95, hataOrani}] sırasıyla verilir.
 */
export function dirsek(basamaklar, okumaSiniri = 800, hataSiniri = 0.005) {
  let son = null;
  for (const b of basamaklar) {
    const gecti =
      b.okumaP95 !== null &&
      b.okumaP95 < okumaSiniri &&
      b.hataOrani < hataSiniri;
    if (!gecti) return { sonGecen: son, ilkKalan: b.kisi };
    son = b.kisi;
  }
  return { sonGecen: son, ilkKalan: null };
}

const sayi = (deger, birim) => {
  if (deger === null) return "—";
  if (birim === "oran") return `%${(deger * 100).toFixed(2)}`;
  if (birim === "%") return `%${deger.toFixed(0)}`;
  return `${Math.round(deger)} ms`;
};

/** Tek senaryonun Markdown tablosu. */
export function tablo(satirlar) {
  const sinir = s =>
    s.birim === "oran"
      ? `< %${s.sinir * 100}`
      : s.birim === "%"
        ? `< %${s.sinir}`
        : `< ${s.sinir} ms`;
  return [
    "| Ölçüt | Değer | Sınır | Sonuç |",
    "| ----- | ----- | ----- | ----- |",
    ...satirlar.map(
      s =>
        `| ${s.olcut} | ${sayi(s.deger, s.birim)} | ${sinir(s)} | ${s.durum} |`
    ),
  ].join("\n");
}
