// T2 yük testi: k6 senaryolarının ortak parçaları (giriş, kayıttan sekme
// açma, ölçüler). Tarif: ops/yuk/README.md.
//
// Ortam:
//   API_URL, ANON_KEY       kendi kurulan Supabase (127.0.0.1:18000)
//   ORBIT_YEREL_SIFRE       tohumun bütün hesaplara verdiği şifre
//   HESAPLAR                scripts/yuk/hesaplar.mjs çıktısı
//   KAYIT                   scripts/yuk/istek-katalogu.mjs ham kaydı
//   KATMAN                  (T3 deneyi C) API katmanının adresi; doluysa her
//                           sekmenin istekleri tek paket olarak oraya gider
//   ISTEMCI_ONBELLEK        "1": aynı oturumda 60 sn içinde tekrar edilen
//                           okumalar atlanır (uygulamanın sorgu önbelleğini
//                           taklit eder; T3c'nin düzelteceği tekrarlar)
import http from "k6/http";
import { sleep } from "k6";
import { SharedArray } from "k6/data";
import { Rate, Trend } from "k6/metrics";
import { istekTuru, kimlikleriDegistir, rolSec } from "./yerine.js";

export const API = __ENV.API_URL;
export const ANON = __ENV.ANON_KEY;
// İstek zaman aşımı: k6 varsayılanı 60 sn. Sistem boğulunca binlerce istek
// askıda kalıp k6'nın belleğini dolduruyordu (T2 gece: 4 GB'ta öldürüldü).
// 20 sn'yi aşan istek zaten başarısız sayılır.
const ZAMAN_ASIMI = __ENV.ZAMAN_ASIMI || "20s";
const SIFRE = __ENV.ORBIT_YEREL_SIFRE;
const KATMAN = __ENV.KATMAN || "";
const ISTEMCI_ONBELLEK = __ENV.ISTEMCI_ONBELLEK === "1";
// Sanal kullanıcı başına (k6'da modül durumu kullanıcıya özeldir): son
// okuma zamanı, istek anahtarına göre.
const sonOkuma = new Map();

export const hesaplar = new SharedArray("hesaplar", () =>
  JSON.parse(open(__ENV.HESAPLAR))
);
export const kayit = new SharedArray(
  "kayit",
  () => JSON.parse(open(__ENV.KAYIT)).roller
);

export const olcu = {
  okuma: new Trend("okuma_suresi", true),
  yazma: new Trend("yazma_suresi", true),
  giris: new Trend("giris_suresi", true),
  sekme: new Trend("sekme_suresi", true),
  yayin: new Trend("yayin_ulasma", true),
  hata: new Rate("hata_orani"),
  // T3 ek senaryoları: giriş/yenilemede sınır reddi (429) ayrı sayılır.
  sinir: new Rate("sinir_reddi"),
  yenileme: new Trend("yenileme_suresi", true),
};

// Paylaşılan IP taklidi (T3, ortakip/yenileme senaryoları). Giriş sınırı
// `X-Yuk-Istemci` başlığına göre sayılır; null ise her hesap kendi "IP"si,
// doluysa aynı değeri taşıyanlar tek ağdan (ör. dershane wifi'si) girer.
let ipGrubu = null;
export function ipGrubuAyarla(deger) {
  ipGrubu = deger;
}

/** Düşünme süresi: gerçek kullanımın yarısı, 2–5 sn. */
export function dusun(alt = 2, ust = 5) {
  sleep(alt + Math.random() * (ust - alt));
}

const rolHesaplari = {};
// Her 100 sıranın içinde rolün dilimi: [başlangıç, adet] (`rolSec` ile aynı).
const DILIM = {
  student: [0, 60],
  parent: [60, 30],
  teacher: [90, 8],
  admin: [98, 2],
};
/**
 * Sanal kullanıcıya bir hesap verir; aynı sıra hep aynı hesabı alır ve
 * aynı roldeki kullanıcılar listeyi sırayla paylaşır. Hesap sayısı yetmezse
 * (ör. 60 öğretmen, 80 öğretmen kullanıcısı) baştan döner: aynı öğretmen
 * iki cihazdan girmiş olur.
 */
export function hesapSec(sira, rol = rolSec(sira)) {
  if (!rolHesaplari[rol])
    rolHesaplari[rol] = hesaplar.filter(h => h.rol === rol);
  const liste = rolHesaplari[rol];
  const [bas, adet] = DILIM[rol];
  const yerinde = rolSec(sira) === rol;
  const sirasi = yerinde
    ? Math.floor(sira / 100) * adet + ((sira % 100) - bas)
    : sira;
  return liste[sirasi % liste.length];
}

export function rolKaydi(rol) {
  return kayit.find(r => r.rol === rol);
}

const ortakBaslik = hesap => ({
  apikey: ANON,
  "Content-Type": "application/json",
  // Giriş sınırı kişi başına işlesin (docker-compose.yuk.yml); ortak IP
  // senaryolarında grup başına.
  "X-Yuk-Istemci": ipGrubu ?? hesap.no,
});

/** Gerçek şifreyle giriş; erişim jetonunu ya da null döndürür. */
export function giris(hesap) {
  const sonuc = girisTam(hesap);
  return sonuc ? sonuc.erisim : null;
}

/** Giriş; { erisim, yenileme } ya da null. 429 `sinir_reddi`ne de yazılır. */
export function girisTam(hesap) {
  const yanit = http.post(
    `${API}/auth/v1/token?grant_type=password`,
    JSON.stringify({ email: `${hesap.no}@orbit.invalid`, password: SIFRE }),
    {
      headers: ortakBaslik(hesap),
      tags: { islem: "giris" },
      timeout: ZAMAN_ASIMI,
    }
  );
  olcu.giris.add(yanit.timings.duration);
  const tamam = yanit.status === 200;
  olcu.hata.add(!tamam, { islem: "giris" });
  olcu.sinir.add(yanit.status === 429, { islem: "giris" });
  return tamam
    ? {
        erisim: yanit.json("access_token"),
        yenileme: yanit.json("refresh_token"),
      }
    : null;
}

/** Jeton yenileme (uygulama ~55. dakikada kendiliğinden yapar). */
export function jetonYenile(hesap, yenilemeJetonu) {
  const yanit = http.post(
    `${API}/auth/v1/token?grant_type=refresh_token`,
    JSON.stringify({ refresh_token: yenilemeJetonu }),
    {
      headers: ortakBaslik(hesap),
      tags: { islem: "yenileme" },
      timeout: ZAMAN_ASIMI,
    }
  );
  olcu.yenileme.add(yanit.timings.duration);
  const tamam = yanit.status === 200;
  olcu.hata.add(!tamam, { islem: "yenileme" });
  olcu.sinir.add(yanit.status === 429, { islem: "yenileme" });
  return tamam;
}

/**
 * Kayıttaki bir sekmenin isteklerini sanal kullanıcının kimlikleriyle,
 * tarayıcı gibi paralel (aynı anda en çok 6) gönderir. Kayıtta da hata alan
 * istek (uygulamanın beklediği 4xx) tekrarda hata sayılmaz.
 */
export function sekmeAc(jeton, hesap, rk, sekme) {
  let secilen = sekme.istekler.filter(
    i => istekTuru(i.yontem, i.yol) !== "atla"
  );
  if (ISTEMCI_ONBELLEK) {
    const simdi = Date.now();
    secilen = secilen.filter(i => {
      if (istekTuru(i.yontem, i.yol) !== "okuma") return true;
      const anahtar = `${i.yontem} ${i.yol} ${i.govde ?? ""}`;
      const son = sonOkuma.get(anahtar);
      if (son !== undefined && simdi - son < 60000) return false;
      sonOkuma.set(anahtar, simdi);
      return true;
    });
  }
  if (secilen.length === 0) return;
  if (KATMAN) return paketAc(jeton, hesap, rk, sekme, secilen);
  const istekler = secilen.map(i => ({
    method: i.yontem,
    url: API + kimlikleriDegistir(i.yol, rk.kimlik, hesap.kimlik),
    body: kimlikleriDegistir(i.govde, rk.kimlik, hesap.kimlik),
    params: {
      headers: { ...ortakBaslik(hesap), Authorization: `Bearer ${jeton}` },
      tags: { islem: istekTuru(i.yontem, i.yol), sekme: sekme.ad },
      timeout: ZAMAN_ASIMI,
      // Gövde kullanılmıyor (yalnız durum ve süre); bellekte tutulmasın.
      responseType: "none",
    },
  }));
  const baslangic = Date.now();
  const yanitlar = http.batch(istekler);
  olcu.sekme.add(Date.now() - baslangic, { sekme: sekme.ad });
  yanitlar.forEach((yanit, n) => {
    const tur = istekTuru(secilen[n].yontem, secilen[n].yol);
    (tur === "okuma" ? olcu.okuma : olcu.yazma).add(yanit.timings.duration, {
      sekme: sekme.ad,
    });
    const kayittaHata = secilen[n].durum !== null && secilen[n].durum >= 400;
    const hata =
      yanit.status === 0 ||
      yanit.status >= 500 ||
      (yanit.status >= 400 && !kayittaHata);
    olcu.hata.add(hata, { islem: tur });
  });
}

/**
 * T3 deneyi C: sekmenin istekleri API katmanına tek paket olarak gider.
 * Ölçü: paketin süresi sekme süresine ve (okuma ağırlıklı olduğu için)
 * okuma süresine yazılır; her alt yanıt hata sayımına girer.
 */
function paketAc(jeton, hesap, rk, sekme, secilen) {
  const istekler = secilen.map(i => ({
    yontem: i.yontem,
    yol: kimlikleriDegistir(i.yol, rk.kimlik, hesap.kimlik),
    govde: kimlikleriDegistir(i.govde, rk.kimlik, hesap.kimlik) ?? null,
  }));
  const baslangic = Date.now();
  const yanit = http.post(`${KATMAN}/paket/v1`, JSON.stringify({ istekler }), {
    headers: {
      ...ortakBaslik(hesap),
      Authorization: `Bearer ${jeton}`,
      "Content-Type": "application/json",
    },
    tags: { islem: "paket", sekme: sekme.ad },
    timeout: ZAMAN_ASIMI,
  });
  const sure = Date.now() - baslangic;
  olcu.sekme.add(sure, { sekme: sekme.ad });
  olcu.okuma.add(yanit.timings.duration, { sekme: sekme.ad });
  if (yanit.status !== 200) {
    olcu.hata.add(true, { islem: "paket" });
    return;
  }
  const alt = yanit.json("yanitlar") || [];
  alt.forEach((a, n) => {
    const kayittaHata = secilen[n].durum !== null && secilen[n].durum >= 400;
    const hata =
      a.durum === 0 || a.durum >= 500 || (a.durum >= 400 && !kayittaHata);
    olcu.hata.add(hata, {
      islem: istekTuru(secilen[n].yontem, secilen[n].yol),
    });
  });
}

/**
 * Tek bir çağrı (senaryoların elle yazdığı işler). `kabul`: hata
 * sayılmayacak durumlar (ör. aynı teslimi ikinci kez işaretlemenin 409'u;
 * uygulama da bunu bekler).
 */
export function rest(jeton, hesap, yontem, yol, govde, secenek = {}) {
  const { tur = "yazma", baslik = {}, kabul = [], ham = false } = secenek;
  const yanit = http.request(
    yontem,
    `${API}${yol}`,
    govde == null ? null : ham ? govde : JSON.stringify(govde),
    {
      headers: {
        ...ortakBaslik(hesap),
        Authorization: `Bearer ${jeton}`,
        ...baslik,
      },
      tags: { islem: tur },
      timeout: ZAMAN_ASIMI,
    }
  );
  (tur === "okuma" ? olcu.okuma : olcu.yazma).add(yanit.timings.duration);
  olcu.hata.add(
    yanit.status === 0 ||
      (yanit.status >= 400 && !kabul.includes(yanit.status)),
    { islem: tur }
  );
  return yanit;
}
