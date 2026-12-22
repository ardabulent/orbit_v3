// T2 yük testi senaryoları (tasarım §4, tarif: ops/yuk/README.md).
//
//   SENARYO=merdiven  100→300→500→700→1000 kişi, basamak başına 5 dk
//   SENARYO=giris     KISI kişi 60 sn içinde gerçek şifreyle girer
//   SENARYO=sonuc     KISI kişi aynı 30 sn içinde sonuç sekmelerini açar
//   SENARYO=yazma     60 öğretmen yoklama + teslim, 200 öğrenci QR, 5 dk
//   SENARYO=canli     KISI kişi canlı kanallarda, 3 toplu duyuru
//   SENARYO=foto      KISI'nin %10'u 1 dk içinde fotoğraf yükler
//   SENARYO=kotu      700 kişi gezinir + yazma + canlı; yedek `kos.sh`'tan
//   SENARYO=sekme     KISI kişi, tek rol (ROL) ve tek sekme (SEKME_NO, kayıttaki
//                     sıra) SURE boyunca; ağır sekmeleri ayıklamak için (T3,
//                     `ops/yuk/sekme-tarama.sh`). Önbellek taklidi yok: her
//                     açılış bütün istekleri atar (sekmenin soğuk maliyeti).
//   SENARYO=derse     KISI öğrenci 60 sn'de girer, panel açılır; ders saati
//                     gelince 30 sn içinde hepsi "Derse katıl"a basar, sekme
//                     gizlenir (yanıt süresi paketi gider; OLCUM_YAYMA=1 ise
//                     0–90 sn içinde, T3a-6 istemcisi), sonra Ödevler açılır.
//                     Ders kimlikleri DERSLER dosyasından (sınıf → ders).
//   SENARYO=ortakip   KISI kişi 60 sn içinde girer; ORTAK_IP kişi aynı ağdan
//                     (aynı IP) gelir (0 = herkes ayrı). Giriş sınırı ölçülür.
//   SENARYO=yenileme  KISI kişi girer; YENILEME_SN sonra hepsi 60 sn içinde
//                     jetonunu yeniler (uygulamanın ~55. dakikası). ORTAK_IP
//                     burada da geçerli.
//   SENARYO=dersici   (T6) ders sırasında her şey birden: KISI öğrenci derse
//                     katılır (derse ile aynı), aynı anda 60 öğretmen yoklama
//                     + teslim, 200 öğrenci yüz yüze sınıfta QR okutur, KISI'nin
//                     %10'u ders saatinden sonraki 5 dk içinde fotoğraf yükler.
//                     SURE boyunca (öneri 10m). DERSLER gerekir.
//   SENARYO=karma     (T6) farklı işler aynı anda: 300 kişi gezinir, 200 kişi
//                     giriş yapar, 150 öğrenci derse katılır, 100 kişi sonuç
//                     sekmelerini açar, 60 öğretmen yoklama alır, 100 öğrenci
//                     QR okutur, 70 öğrenci fotoğraf yükler, 100 kişi canlı
//                     kanalda bekler ve 3 duyuru yayınlanır. Ders ve sonuç
//                     fırtınası aynı saniyeye (t0) denk gelir. DERSLER gerekir.
//
// Sanal kullanıcı rolü karması %60 öğrenci, %30 veli, %8 öğretmen, %2
// yönetici (`yerine.js` → rolSec). Gezinti, uygulamanın kayıttaki
// isteklerini tekrarlar (`ortak.js` → sekmeAc).
import exec from "k6/execution";
import { sleep } from "k6";
import { canliTut } from "./canli.js";
import { Trend } from "k6/metrics";
import {
  dusun,
  giris,
  girisTam,
  hesapSec,
  hesaplar,
  ipGrubuAyarla,
  jetonYenile,
  rest,
  rolKaydi,
  sekmeAc,
} from "./ortak.js";

const SENARYO = __ENV.SENARYO || "merdiven";
const KISI = Number(__ENV.KISI || 700);
const BASAMAK = __ENV.BASAMAK || "5m";
// Basamağa çıkış süresi; ani sıçrama testi için kısaltılır (ör. RAMPA=10s).
const RAMPA = __ENV.RAMPA || "1m";
const MERDIVEN = (__ENV.MERDIVEN || "100,300,500,700,1000")
  .split(",")
  .map(Number);
const SURE = __ENV.SURE || "5m";
const HAZIRLIK_SN = 120; // gezinti dışı senaryolarda girişlerin yayıldığı süre

const ESIKLER = {
  okuma_suresi: ["p(95)<800"],
  yazma_suresi: ["p(95)<1500"],
  giris_suresi: ["p(95)<3000"],
  hata_orani: ["rate<0.005"],
  yayin_ulasma: ["p(95)<3000"],
};

function merdivenAsamalari() {
  const asamalar = [];
  for (const kisi of MERDIVEN)
    asamalar.push(
      { duration: RAMPA, target: kisi },
      { duration: BASAMAK, target: kisi }
    );
  asamalar.push({ duration: "30s", target: 0 });
  return asamalar;
}

const yazmaSenaryolari = {
  ogretmen: {
    executor: "constant-vus",
    vus: 60,
    duration: SURE,
    exec: "ogretmenYazar",
  },
  qr: { executor: "constant-vus", vus: 200, duration: SURE, exec: "ogrenciQr" },
};

const ROL = __ENV.ROL || "student";
const SEKME_NO = Number(__ENV.SEKME_NO || 0);

const SENARYOLAR = {
  sekme: {
    sekme: {
      executor: "constant-vus",
      vus: KISI,
      duration: SURE,
      exec: "sekmeGez",
    },
  },
  merdiven: {
    merdiven: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: merdivenAsamalari(),
      gracefulRampDown: "30s",
      exec: "gezinti",
    },
  },
  giris: {
    giris: {
      executor: "per-vu-iterations",
      vus: KISI,
      iterations: 1,
      maxDuration: "5m",
      exec: "girisFirtinasi",
    },
  },
  sonuc: {
    sonuc: {
      executor: "per-vu-iterations",
      vus: KISI,
      iterations: 1,
      maxDuration: "10m",
      exec: "sonucFirtinasi",
    },
  },
  yazma: yazmaSenaryolari,
  canli: {
    canli: {
      executor: "per-vu-iterations",
      vus: KISI,
      iterations: 1,
      maxDuration: "15m",
      exec: "canliBekler",
    },
    yayinci: {
      executor: "per-vu-iterations",
      vus: 1,
      iterations: 1,
      maxDuration: "15m",
      exec: "duyuruYayinlar",
    },
  },
  foto: {
    foto: {
      executor: "per-vu-iterations",
      vus: Math.ceil(KISI / 10),
      iterations: 1,
      maxDuration: "5m",
      exec: "fotoYukler",
    },
  },
  kotu: {
    gezinti: {
      executor: "constant-vus",
      vus: 700,
      duration: "15m",
      exec: "gezinti",
    },
    ogretmen: { ...yazmaSenaryolari.ogretmen, duration: "15m" },
    qr: { ...yazmaSenaryolari.qr, duration: "15m" },
    canli: {
      executor: "per-vu-iterations",
      vus: 700,
      iterations: 1,
      maxDuration: "18m",
      exec: "canliBekler",
    },
    yayinci: {
      executor: "per-vu-iterations",
      vus: 1,
      iterations: 1,
      maxDuration: "18m",
      exec: "duyuruYayinlar",
    },
  },
};
// T3 ek senaryoları (2026-12-15): testte olmayan gerçek davranışlar.
const tekSefer = (fonksiyon, sure = "10m") => ({
  [SENARYO]: {
    executor: "per-vu-iterations",
    vus: KISI,
    iterations: 1,
    maxDuration: sure,
    exec: fonksiyon,
  },
});
SENARYOLAR.derse = tekSefer("derseKatil");
SENARYOLAR.ortakip = tekSefer("ortakIpGiris", "5m");
SENARYOLAR.yenileme = tekSefer("topluYenileme", "15m");

// T6 birleşik senaryolar. Her grup ayrı hesaplar kullanır: k6 sanal kişi
// numarası (idInTest) senaryolar arasında artarak sürer.
const birKez = (vus, fonksiyon, sure = "15m") => ({
  executor: "per-vu-iterations",
  vus,
  iterations: 1,
  maxDuration: sure,
  exec: fonksiyon,
});
SENARYOLAR.dersici = {
  derse: birKez(KISI, "derseKatil"),
  ogretmen: { ...yazmaSenaryolari.ogretmen },
  qr: { ...yazmaSenaryolari.qr },
  foto: birKez(Math.ceil(KISI / 10), "fotoDersSirasinda"),
};
SENARYOLAR.karma = {
  gezinti: {
    executor: "constant-vus",
    vus: 300,
    duration: SURE,
    exec: "gezinti",
  },
  giris: birKez(200, "girisFirtinasi", "5m"),
  derse: birKez(150, "derseKatil"),
  sonuc: birKez(100, "sonucFirtinasi"),
  ogretmen: { ...yazmaSenaryolari.ogretmen },
  qr: { ...yazmaSenaryolari.qr, vus: 100 },
  foto: birKez(70, "fotoDersSirasinda"),
  canli: birKez(100, "canliBekler"),
  yayinci: birKez(1, "duyuruYayinlar"),
};

if (!SENARYOLAR[SENARYO]) throw new Error(`bilinmeyen SENARYO: ${SENARYO}`);

export const options = {
  scenarios: SENARYOLAR[SENARYO],
  // Merdivende genel eşik anlamsız (1000'de kalması beklenir); basamak
  // basamak değerlendirmeyi özetleyici yapar (`scripts/yuk/ozet.mjs`).
  thresholds: SENARYO === "merdiven" ? {} : ESIKLER,
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max", "count"],
  setupTimeout: "10m",
  // Sekme taramasında her ölçü rolü taşısın (sekme adları rollerde ortak).
  tags: SENARYO === "sekme" ? { rol: ROL } : {},
  // Bellek (2026-12-16): adreslerde kimlik var; k6 her farklı `url`/`name`
  // için ayrı zaman serisi tuttuğundan 700 kişide 5 GB'a şişip öldü. Özet
  // yalnız ölçü adlarına ve `islem`/`sekme` etiketlerine bakar.
  systemTags: [
    "status",
    "method",
    "scenario",
    "error",
    "error_code",
    "expected_response",
  ],
};

const bugun = () =>
  new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const kurum = () => hesaplar[0].kimlik.kurum;

// --- Hazırlık: QR oturumları ve ortak zaman --------------------------------

/**
 * Her sınıf için bir öğretmen bugünün QR yoklamasını açar (gerçekte
 * öğretmenin ekranı). Öğrenci sanal kullanıcıları kodu bu öğretmenin
 * jetonuyla tazeler, sonra kendi jetonuyla okutur. Ortak başlangıç anı
 * (t0) duyuru ve fırtına senaryolarını hizalar.
 */
export function setup() {
  const t0 = Date.now() + HAZIRLIK_SN * 1000;
  if (!["yazma", "kotu", "dersici", "karma"].includes(SENARYO))
    return { t0, qr: {} };
  const qr = {};
  const ogretmenler = hesaplar.filter(
    h => h.rol === "teacher" && h.kimlik.sinif
  );
  for (const ogretmen of ogretmenler) {
    const sinif = ogretmen.kimlik.sinif;
    if (qr[sinif]) continue;
    const jeton = giris(ogretmen);
    if (!jeton) continue;
    const oturum = oturumAc(jeton, ogretmen, sinif, "08:00:00");
    if (!oturum) continue;
    rest(jeton, ogretmen, "POST", "/rest/v1/rpc/start_qr_attendance", {
      target_session_id: oturum,
    });
    qr[sinif] = { jeton, oturum, ogretmen };
  }
  return { t0, qr };
}

/** Bugünün yoklama oturumunu bulur ya da açar (uygulamanın yaptığı gibi). */
function oturumAc(jeton, hesap, sinif, saat) {
  const kosul = `organization_id=eq.${kurum()}&class_id=eq.${sinif}&session_date=eq.${bugun()}&subject_id=is.null&starts_at=eq.${saat}&archived_at=is.null`;
  const bul = () =>
    rest(
      jeton,
      hesap,
      "GET",
      `/rest/v1/attendance_sessions?${kosul}&select=id`,
      null,
      { tur: "okuma" }
    );
  let satir = bul().json();
  if (Array.isArray(satir) && satir[0]) return satir[0].id;
  const ekle = rest(
    jeton,
    hesap,
    "POST",
    "/rest/v1/attendance_sessions?select=id",
    {
      organization_id: kurum(),
      class_id: sinif,
      session_date: bugun(),
      subject_id: null,
      starts_at: saat,
    },
    { baslik: { Prefer: "return=representation" }, kabul: [409] }
  );
  if (ekle.status === 201) return ekle.json()[0].id;
  satir = bul().json();
  return Array.isArray(satir) && satir[0] ? satir[0].id : null;
}

// --- Gezinti ---------------------------------------------------------------

const vu = { jeton: null, bitis: 0 };

function oturumHazir(hesap, rk) {
  if (vu.jeton && Date.now() < vu.bitis) return true;
  vu.jeton = giris(hesap);
  // Jeton 1 saat geçerli; uygulama 50 dakikada tazeler.
  vu.bitis = Date.now() + 50 * 60e3;
  if (!vu.jeton) return false;
  sekmeAc(vu.jeton, hesap, rk, rk.sekmeler[0]);
  return true;
}

/** Panel açık, kullanıcı sekmeler arasında dolaşır; öğretmen arada yazar. */
export function gezinti() {
  const hesap = hesapSec(exec.vu.idInTest - 1);
  const rk = rolKaydi(hesap.rol);
  if (!oturumHazir(hesap, rk)) {
    sleep(5);
    return;
  }
  dusun();
  const sekmeler = rk.sekmeler.length > 1 ? rk.sekmeler.slice(1) : rk.sekmeler;
  sekmeAc(
    vu.jeton,
    hesap,
    rk,
    sekmeler[Math.floor(Math.random() * sekmeler.length)]
  );
  if (hesap.rol === "teacher" && Math.random() < 0.2)
    yoklamaAl(vu.jeton, hesap);
}

/** Tek rol, tek sekme: kullanıcı bir kez girer, aynı sekmeyi açıp durur. */
export function sekmeGez() {
  const hesap = hesapSec(exec.vu.idInTest - 1, ROL);
  const rk = rolKaydi(ROL);
  if (!vu.jeton || Date.now() >= vu.bitis) {
    vu.jeton = giris(hesap);
    vu.bitis = Date.now() + 50 * 60e3;
    if (!vu.jeton) {
      sleep(5);
      return;
    }
  }
  sekmeAc(vu.jeton, hesap, rk, rk.sekmeler[SEKME_NO]);
  dusun();
}

// --- Fırtınalar ------------------------------------------------------------

export function girisFirtinasi() {
  sleep(Math.random() * 60);
  const hesap = hesapSec(exec.vu.idInTest - 1);
  const rk = rolKaydi(hesap.rol);
  const jeton = giris(hesap);
  if (jeton) sekmeAc(jeton, hesap, rk, rk.sekmeler[0]);
}

const SONUC_SEKMESI = /sınav|deneme|rapor|gelişim|net|başarı|takip/i;

export function sonucFirtinasi(veri) {
  const hesap = hesapSec(exec.vu.idInTest - 1);
  const rk = rolKaydi(hesap.rol);
  sleep(Math.random() * (HAZIRLIK_SN - 20));
  const jeton = giris(hesap);
  if (!jeton) return;
  sleep(Math.max(0, (veri.t0 - Date.now()) / 1000) + Math.random() * 30);
  const sekmeler = rk.sekmeler.filter(s => SONUC_SEKMESI.test(s.ad));
  for (const sekme of sekmeler.length ? sekmeler : rk.sekmeler.slice(1, 3)) {
    sekmeAc(jeton, hesap, rk, sekme);
    dusun(1, 3);
  }
}

// --- Yazma -----------------------------------------------------------------

/** Öğretmen: sınıfının yoklamasını alır, bir ödev teslimi işaretler. */
function yoklamaAl(jeton, hesap) {
  const sinif = hesap.kimlik.sinif;
  if (!sinif) return;
  const saat = `${String(9 + Math.floor(Math.random() * 8)).padStart(2, "0")}:00:00`;
  const oturum = oturumAc(jeton, hesap, sinif, saat);
  if (!oturum) return;
  const ogrenciler = rest(
    jeton,
    hesap,
    "GET",
    `/rest/v1/class_enrollments?class_id=eq.${sinif}&archived_at=is.null&select=student_id`,
    null,
    { tur: "okuma" }
  ).json();
  if (!Array.isArray(ogrenciler) || ogrenciler.length === 0) return;
  const durumlar = [
    "present",
    "present",
    "present",
    "present",
    "late",
    "absent",
  ];
  rest(jeton, hesap, "POST", "/rest/v1/rpc/record_attendance", {
    target_session_id: oturum,
    entries: ogrenciler.map(o => ({
      student_id: o.student_id,
      status: durumlar[Math.floor(Math.random() * durumlar.length)],
    })),
  });
  const odev = rest(
    jeton,
    hesap,
    "GET",
    `/rest/v1/homework_assignments?organization_id=eq.${kurum()}&class_id=eq.${sinif}&archived_at=is.null&select=id&order=assigned_on.desc&limit=1`,
    null,
    { tur: "okuma" }
  ).json();
  if (Array.isArray(odev) && odev[0]) {
    const ogrenci =
      ogrenciler[Math.floor(Math.random() * ogrenciler.length)].student_id;
    // Aynı teslim ikinci kez işaretlenirse 409 döner; uygulama da bunu bekler.
    rest(
      jeton,
      hesap,
      "POST",
      "/rest/v1/homework_submissions",
      {
        organization_id: kurum(),
        homework_id: odev[0].id,
        student_id: ogrenci,
      },
      { kabul: [409] }
    );
  }
}

export function ogretmenYazar() {
  const hesap = hesapSec(exec.vu.idInTest - 1, "teacher");
  if (!vu.jeton) vu.jeton = giris(hesap);
  if (!vu.jeton) {
    sleep(5);
    return;
  }
  yoklamaAl(vu.jeton, hesap);
  dusun();
}

/** Öğrenci: öğretmenin ekranındaki kodu (öğretmen jetonuyla) alır, okutur. */
export function ogrenciQr(veri) {
  const hesap = hesapSec(exec.vu.idInTest - 1, "student");
  const tahta = veri.qr[hesap.kimlik.sinif];
  if (!tahta) {
    sleep(10);
    return;
  }
  if (!vu.jeton) vu.jeton = giris(hesap);
  if (!vu.jeton) {
    sleep(5);
    return;
  }
  const kod = rest(
    tahta.jeton,
    tahta.ogretmen,
    "POST",
    "/rest/v1/rpc/qr_attendance_code",
    { target_session_id: tahta.oturum },
    { tur: "okuma" }
  );
  if (kod.status === 200)
    rest(vu.jeton, hesap, "POST", "/rest/v1/rpc/check_in_with_qr", {
      code: kod.json(),
    });
  dusun(5, 10);
}

// --- Canlı bildirim --------------------------------------------------------

const YAYIN_SN = [180, 300, 420];

export function canliBekler(veri) {
  const hesap = hesapSec(exec.vu.idInTest - 1);
  const rk = rolKaydi(hesap.rol);
  sleep(Math.random() * (HAZIRLIK_SN - 20));
  const jeton = giris(hesap);
  if (!jeton) return;
  const bitis = veri.t0 + (YAYIN_SN[YAYIN_SN.length - 1] + 120) * 1000;
  canliTut(
    jeton,
    hesap,
    rk,
    Math.max(60, (bitis - Date.now()) / 1000),
    YAYIN_SN.map(s => veri.t0 + s * 1000)
  );
}

export function duyuruYayinlar(veri) {
  const yonetici = hesaplar.find(h => h.rol === "admin");
  const jeton = giris(yonetici);
  if (!jeton) return;
  for (const [n, saniye] of YAYIN_SN.entries()) {
    sleep(Math.max(0, (veri.t0 + saniye * 1000 - Date.now()) / 1000));
    rest(jeton, yonetici, "POST", "/rest/v1/daily_feed_posts", {
      organization_id: kurum(),
      class_id: null,
      title: `Yük testi duyurusu ${n + 1}`,
      body: "Toplu duyuru ulaşma süresi ölçümü.",
    });
  }
}

// --- Fotoğraf --------------------------------------------------------------

const FOTO = (() => {
  const bayt = new Uint8Array(300 * 1024);
  for (let i = 0; i < bayt.length; i++) bayt[i] = (i * 2654435761) & 0xff;
  return bayt.buffer;
})();

/** Öğrenci yanlış defterine kayıt ekler ve ~300 KB fotoğraf bağlar. */
export function fotoYukler() {
  sleep(Math.random() * 60);
  fotoYukle();
}

/** Ders sırasında: ders saatinden (t0) sonraki 5 dk içinde yükler. */
export function fotoDersSirasinda(veri) {
  sleep(Math.max(0, (veri.t0 - Date.now()) / 1000) + Math.random() * 300);
  fotoYukle();
}

function fotoYukle() {
  const hesap = hesapSec(exec.vu.idInTest - 1, "student");
  const jeton = giris(hesap);
  if (!jeton) return;
  const ders = rest(
    jeton,
    hesap,
    "GET",
    `/rest/v1/subjects?organization_id=eq.${kurum()}&select=id&limit=1`,
    null,
    {
      tur: "okuma",
    }
  ).json();
  if (!Array.isArray(ders) || !ders[0]) return;
  const kayit = rest(
    jeton,
    hesap,
    "POST",
    "/rest/v1/mistake_entries?select=id",
    {
      organization_id: kurum(),
      student_id: hesap.kimlik.ogrenci,
      subject_id: ders[0].id,
      topic: "Yük testi",
      note: "",
      status: "review",
    },
    { baslik: { Prefer: "return=representation" } }
  );
  if (kayit.status !== 201) return;
  const kimlik = kayit.json()[0].id;
  const yol = `${kurum()}/${hesap.kimlik.ogrenci}/${exec.vu.idInTest}-${Date.now()}.jpg`;
  const yukleme = rest(
    jeton,
    hesap,
    "POST",
    `/storage/v1/object/mistake-photos/${yol}`,
    FOTO,
    {
      ham: true,
      baslik: { "Content-Type": "image/jpeg", "x-upsert": "false" },
    }
  );
  if (yukleme.status === 200) {
    rest(jeton, hesap, "PATCH", `/rest/v1/mistake_entries?id=eq.${kimlik}`, {
      photo_path: yol,
    });
  }
}

// --- T3 ek senaryoları -----------------------------------------------------

const ORTAK_IP = Number(__ENV.ORTAK_IP || 0);
const OLCUM_YAYMA = __ENV.OLCUM_YAYMA === "1";
const YENILEME_SN = Number(__ENV.YENILEME_SN || 150);
const DERS_ISTEYEN = ["derse", "dersici", "karma"];
const DERSLER = DERS_ISTEYEN.includes(SENARYO)
  ? JSON.parse(open(__ENV.DERSLER || "/veri/derse-dersler.json"))
  : {};
const katilma = new Trend("katilma_suresi", true);
const olcumPaketi = new Trend("olcum_paketi_suresi", true);

function ipGrubuSec() {
  if (ORTAK_IP > 0)
    ipGrubuAyarla(`ag-${Math.floor((exec.vu.idInTest - 1) / ORTAK_IP)}`);
}

/**
 * Tarayıcının 5 dakikalık yanıt süresi paketi: rolün kayıttaki istek
 * adlarından en çok 30 işlem, karışık sırayla (her tarayıcıda sıra farklı;
 * kilitlenmeyi doğuran tam bu).
 */
function olcumPaketiYap(rk) {
  const adlar = new Set();
  for (const sekme of rk.sekmeler)
    for (const istek of sekme.istekler) {
      const yol = istek.yol.split("?")[0];
      if (yol.startsWith("/rest/v1/rpc/")) adlar.add(`rpc/${yol.slice(13)}`);
      else if (yol.startsWith("/rest/v1/"))
        adlar.add(`tablo/${yol.slice(9)} (${istek.yontem})`);
    }
  const liste = [...adlar].filter(a =>
    /^[a-z]+\/[A-Za-z0-9_.-]{1,60}( \([A-Z]+\))?$/.test(a)
  );
  for (let i = liste.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [liste[i], liste[j]] = [liste[j], liste[i]];
  }
  return liste.slice(0, 30).map(operation => ({
    operation,
    buckets: [
      1 + Math.floor(Math.random() * 5),
      Math.floor(Math.random() * 2),
      0,
      0,
      0,
      0,
    ],
  }));
}

export function derseKatil(veri) {
  const hesap = hesapSec(exec.vu.idInTest - 1, "student");
  const rk = rolKaydi("student");
  sleep(Math.random() * 60);
  const jeton = giris(hesap);
  if (!jeton) return;
  sekmeAc(jeton, hesap, rk, rk.sekmeler[0]);
  // Ders saati: herkes 30 sn içinde "Derse katıl"a basar.
  sleep(Math.max(0, (veri.t0 - Date.now()) / 1000) + Math.random() * 30);
  const ders = DERSLER[hesap.kimlik.sinif];
  if (ders) {
    const yanit = rest(
      jeton,
      hesap,
      "POST",
      "/rest/v1/rpc/join_online_lesson",
      {
        target_entry_id: ders,
      }
    );
    katilma.add(yanit.timings.duration);
  }
  // Zoom'a geçildi, sekme gizlendi: yanıt süresi paketi.
  if (OLCUM_YAYMA) sleep(Math.random() * 90);
  const paket = rest(
    jeton,
    hesap,
    "POST",
    "/rest/v1/rpc/report_request_latency",
    {
      samples: olcumPaketiYap(rk),
    }
  );
  olcumPaketi.add(paket.timings.duration);
  // Ders sırasında arkadan Ödevler.
  dusun(5, 20);
  const odev = rk.sekmeler.find(s => /ödev/i.test(s.ad));
  if (odev) sekmeAc(jeton, hesap, rk, odev);
}

export function ortakIpGiris() {
  ipGrubuSec();
  const hesap = hesapSec(exec.vu.idInTest - 1);
  const rk = rolKaydi(hesap.rol);
  sleep(Math.random() * 60);
  const jeton = giris(hesap);
  if (jeton) sekmeAc(jeton, hesap, rk, rk.sekmeler[0]);
}

export function topluYenileme(veri) {
  ipGrubuSec();
  const hesap = hesapSec(exec.vu.idInTest - 1);
  sleep(Math.random() * 60);
  const oturum = girisTam(hesap);
  if (!oturum) return;
  // Hepsi aynı dakikada girdiği için jetonları da aynı dakikada dolar.
  sleep(
    Math.max(0, (veri.t0 - Date.now()) / 1000) +
      YENILEME_SN -
      HAZIRLIK_SN +
      Math.random() * 60
  );
  jetonYenile(hesap, oturum.yenileme);
}
