#!/usr/bin/env node
// Çok kurumlu yerel örnek veri (ana plan 5.6, karar 2026-11-30).
//
// Dört kurum: iki YKS dershanesi, bir LGS kurumu, iki şubeli bir karma kurum.
// Her birinde 1 yönetici, 10 öğretmen, 30 öğrenci, 30 veli. Sınıflar, ders
// programı, 8 haftalık yoklama, denemeler ve netleri, yazılılar, ödevler ve
// teslimleri, ödeme planları, duyurular, maskot soruları, takip notları ve hedefler.
//
// Her öğrencinin bir profili var (iyi / orta / riskli); devam, ödev, net ve
// ödeme o profilden türer, böylece Takip ve dikkat listesi anlamlı görünür.
// Rastgelelik sabit tohumla üretilir: aynı gün koşulan iki kurulum aynı
// veriyi verir (tarihler bugüne göre kurulur).
//
// Veri arayüzün yazdığı yoldan yazılır (Edge Function, RPC, RLS). Tek istisna
// şifre: 284 hesapla tek tek ilk giriş yapmak yerel giriş sınırına (5 dakikada
// 30) takılırdı; şifreler servis anahtarıyla ortak yerel şifreye çekilir ve
// ilk giriş kilidini aynı tetikleyici kaldırır. Ayrıntı `yerel/ortak.mjs`.
//
// Yalnız yerelde çalışır. Kullanım (depo kökünden, `supabase start` ayaktayken):
//   pnpm yerel:tohum:coklu
// Doğrulama: pnpm yerel:dogrula

import { mkdirSync, writeFileSync } from "node:fs";
import {
  OPERATOR_EPOSTA,
  TohumHatasi,
  bugun,
  edge,
  enGec,
  girisEpostasi,
  girisYap,
  gun,
  haftaGunu,
  haftaninGunu,
  kullanicilar,
  kurumVarMi,
  operatoruHazirla,
  operatoruKilitle,
  rpc,
  sifreyiAyarla,
  tablo,
} from "./yerel/ortak.mjs";
import { gorusmeVerisiniKur } from "./yerel/tohum-gorusme.mjs";
import { ozellikleriKur } from "./yerel/tohum-ozellikler.mjs";
import {
  denemeGunleri as denemeGunleriSec,
  haftaSayisi,
  profilSec,
  yukKurumu,
} from "./yerel/yukProfili.mjs";

// --- Sabit tohumlu rastgelelik ---------------------------------------------

function rastgeleUretici(tohum) {
  let durum = tohum >>> 0;
  return () => {
    durum = (durum + 0x6d2b79f5) >>> 0;
    let t = durum;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = rastgeleUretici(20261130);
const sec = dizi => dizi[Math.floor(rnd() * dizi.length)];
const aralik = (alt, ust) => alt + rnd() * (ust - alt);
const sinirla = (deger, alt, ust) => Math.min(ust, Math.max(alt, deger));
function karistir(dizi) {
  const kopya = [...dizi];
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
  }
  return kopya;
}

// --- Uydurma adlar -----------------------------------------------------------

const KIZ = [
  "Ayşe",
  "Zeynep",
  "Elif",
  "Defne",
  "Ecrin",
  "Azra",
  "Nehir",
  "Selin",
  "Ece",
  "Melis",
  "İrem",
  "Buse",
  "Damla",
  "Ceren",
  "Sude",
  "Yağmur",
  "Esra",
  "Gizem",
  "Nisa",
  "Duru",
  "Eylül",
  "Ada",
  "Beren",
  "Lina",
];
const ERKEK = [
  "Mehmet",
  "Mustafa",
  "Ahmet",
  "Emre",
  "Burak",
  "Can",
  "Deniz",
  "Efe",
  "Kerem",
  "Mert",
  "Arda",
  "Yusuf",
  "Ömer",
  "Kaan",
  "Barış",
  "Onur",
  "Eren",
  "Tuna",
  "Alp",
  "Berk",
  "Umut",
  "Oğuz",
  "Serkan",
  "Volkan",
];
const SOYAD = [
  "Yılmaz",
  "Kaya",
  "Demir",
  "Şahin",
  "Çelik",
  "Yıldız",
  "Yıldırım",
  "Öztürk",
  "Aydın",
  "Özdemir",
  "Arslan",
  "Doğan",
  "Kılıç",
  "Aslan",
  "Çetin",
  "Kara",
  "Koç",
  "Kurt",
  "Özkan",
  "Şimşek",
  "Polat",
  "Korkmaz",
  "Erdoğan",
  "Aksoy",
  "Tekin",
  "Güneş",
  "Bulut",
  "Keskin",
  "Ünal",
  "Acar",
  "Turan",
  "Karaca",
];

function adUretici() {
  const kullanilan = new Set();
  // Soyad verildiyse korunur (kardeş ve veli aynı soyadı taşır); çakışmada
  // önce başka bir ad denenir. Tek adlar 48 × 32 = 1536 bileşim verir; yük
  // profilindeki ~2500 kişide tükenir ve döngü sonsuza giderdi (T2,
  // 2026-12-13). Tükenince çift ad kullanılır ("Ayşe Nur Kaya"); dört küçük
  // kurum o noktaya hiç gelmez, demo verisi değişmez.
  return (soyad = sec(SOYAD), cins = rnd() < 0.5 ? KIZ : ERKEK) => {
    for (let deneme = 0; ; deneme++) {
      const ilk = sec(deneme < 40 ? cins : [...KIZ, ...ERKEK]);
      const ad =
        deneme < 400 ? `${ilk} ${soyad}` : `${ilk} ${sec(cins)} ${soyad}`;
      if (!kullanilan.has(ad)) {
        kullanilan.add(ad);
        return ad;
      }
      if (deneme > 200) soyad = sec(SOYAD);
    }
  };
}

// --- Kurumlar ---------------------------------------------------------------

const YKS_DERSLER = [
  "Türkçe",
  "Matematik",
  "Geometri",
  "Fizik",
  "Kimya",
  "Biyoloji",
  "Tarih",
  "Coğrafya",
  "Edebiyat",
  "Felsefe",
];
const LGS_DERSLER = [
  "Türkçe",
  "Matematik",
  "Fen Bilimleri",
  "İnkılap Tarihi",
  "Din Kültürü",
  "İngilizce",
];
// Deneme bölümleri: [bölüm adı, soru sayısı, dersin adı].
const TYT = [
  ["Türkçe", 40, "Türkçe"],
  ["Sosyal Bilimler", 20, "Tarih"],
  ["Temel Matematik", 40, "Matematik"],
  ["Fen Bilimleri", 20, "Fizik"],
];
const LGS = [
  ["Türkçe", 20, "Türkçe"],
  ["Matematik", 20, "Matematik"],
  ["Fen Bilimleri", 20, "Fen Bilimleri"],
  ["İnkılap Tarihi", 10, "İnkılap Tarihi"],
  ["Din Kültürü", 10, "Din Kültürü"],
  ["İngilizce", 10, "İngilizce"],
];
const SINAV = {
  yks: { bolumler: TYT, ceza: 4, ad: "TYT Deneme", ucret: 60000 },
  lgs: { bolumler: LGS, ceza: 3, ad: "LGS Deneme", ucret: 45000 },
};

// `ORBIT_TOHUM_PROFIL=yuk` (T2 yük testi) beşinci, büyük bir kurum ekler ve
// geçmişi ders yılına uzatır; verilmezse demo verisi aynen kalır.
const PROFIL = profilSec(process.env);

const KURUMLAR = [
  {
    kisaAd: "atlas-yks",
    ad: "Atlas YKS Dershanesi",
    subeler: [
      {
        ad: "Merkez",
        tur: "yks",
        ogretmen: YKS_DERSLER,
        siniflar: ["12-A Sayısal", "12-B Eşit Ağırlık", "11-A Sayısal"],
      },
    ],
  },
  {
    kisaAd: "zirve-akademi",
    ad: "Zirve Akademi",
    subeler: [
      {
        ad: "Merkez",
        tur: "yks",
        ogretmen: YKS_DERSLER,
        siniflar: ["12 Sayısal", "12 Eşit Ağırlık", "Mezun Grubu"],
      },
    ],
  },
  {
    kisaAd: "pusula-lgs",
    ad: "Pusula LGS Kurs Merkezi",
    subeler: [
      {
        ad: "Merkez",
        tur: "lgs",
        // 6 ders, 10 öğretmen: ana derslerde ikişer öğretmen.
        ogretmen: [
          ...LGS_DERSLER,
          "Türkçe",
          "Matematik",
          "Fen Bilimleri",
          "İngilizce",
        ],
        siniflar: ["8-A", "8-B", "7-A"],
      },
    ],
  },
  {
    kisaAd: "kampus-egitim",
    ad: "Kampüs Eğitim Kurumları",
    subeler: [
      {
        ad: "Merkez",
        tur: "yks",
        ogretmen: [
          "Türkçe",
          "Matematik",
          "Fizik",
          "Kimya",
          "Biyoloji",
          "Tarih",
          "Edebiyat",
        ],
        siniflar: ["12-A Sayısal", "11-A Sayısal"],
      },
      {
        ad: "Bornova",
        tur: "lgs",
        ogretmen: ["Matematik", "Fen Bilimleri", "Türkçe"],
        siniflar: ["8-A Bornova"],
      },
    ],
  },
];

if (PROFIL === "yuk") KURUMLAR.push(yukKurumu());

// Ders programı: günde 3 ders, hafta içi.
const DERS_SAATLERI = [
  ["09:00", "09:40"],
  ["10:00", "10:40"],
  ["11:00", "11:40"],
];
const HAFTA = haftaSayisi(PROFIL);

// Profil: devam olasılığı, ödev teslim olasılığı, net oranı, eğilim.
const PROFILLER = {
  iyi: {
    devam: 0.975,
    gec: 0.008,
    odev: 0.96,
    oran: [0.62, 0.8],
    egilim: 0.01,
    odeme: 0.97,
  },
  orta: {
    devam: 0.9,
    gec: 0.02,
    odev: 0.84,
    oran: [0.42, 0.58],
    egilim: 0,
    odeme: 0.85,
  },
  riskli: {
    devam: 0.66,
    gec: 0.05,
    odev: 0.38,
    oran: [0.22, 0.38],
    egilim: -0.03,
    odeme: 0.55,
  },
};
// 10 kişilik sınıfta 2 riskli, 4 orta, 4 iyi.
const SINIF_PROFILLERI = [
  "riskli",
  "riskli",
  "orta",
  "orta",
  "orta",
  "orta",
  "iyi",
  "iyi",
  "iyi",
  "iyi",
];

// --- Yardımcılar ------------------------------------------------------------

/**
 * Son `HAFTA` haftanın bütün günleri, dün dahil; bugün öğretmene kalır.
 * Hafta sonu da ders var (kurum sahibi kararı 2026-12-05: demoda her gün
 * programda ders görünsün; dershaneler hafta sonu da ders yapar).
 */
function gecmisGunler() {
  const gunler = [];
  for (let fark = -HAFTA * 7; fark <= -1; fark++) gunler.push(gun(fark));
  return gunler;
}

/**
 * Optik cevap dizisi: `dogru` soru anahtarla aynı, `yanlis` soru başka bir
 * şık, kalanı boş (" "). Sonuç tablosundaki doğru/yanlış sayılarıyla tutar.
 */
function cevapKagidi(anahtar, dogru, yanlis, siklar) {
  const sira = karistir([...anahtar].map((_, i) => i));
  const cevap = Array.from(anahtar, () => " ");
  sira.forEach((soru, i) => {
    if (i < dogru) cevap[soru] = anahtar[soru];
    else if (i < dogru + yanlis)
      cevap[soru] = sec([...siklar].filter(s => s !== anahtar[soru]));
  });
  return cevap.join("");
}

function parcala(dizi, boy) {
  const parcalar = [];
  for (let i = 0; i < dizi.length; i += boy)
    parcalar.push(dizi.slice(i, i + boy));
  return parcalar;
}

const hesapDefteri = [];

// --- Bir kurum --------------------------------------------------------------

async function kurumKur(OP, kurum, kurumSira) {
  const adUret = adUretici();
  const log = mesaj => console.log(`[tohum] ${kurum.ad}: ${mesaj}`);

  // 1. Kurum ve yönetici.
  const yoneticiAdi = adUret();
  const kurulum = await edge(
    `${kurum.ad} kurulumu`,
    OP,
    "bootstrap-organization",
    {
      organizationName: kurum.ad,
      organizationSlug: kurum.kisaAd,
      branchName: kurum.subeler[0].ad,
      adminFullName: yoneticiAdi,
    }
  );
  const org = kurulum.organization_id;
  const yoneticiNo = kurulum.login_number ?? kurulum.admin_login_number;
  const kimlikler = await kullanicilar();
  await sifreyiAyarla(kimlikler.get(girisEpostasi(yoneticiNo)));
  const ADM = await girisYap(`${kurum.ad} yönetici`, girisEpostasi(yoneticiNo));
  hesapDefteri.push([kurum.ad, "Yönetici", yoneticiAdi, yoneticiNo]);

  const [ilkSube] = await tablo(
    "şube",
    ADM,
    "GET",
    `branches?organization_id=eq.${org}&select=id`
  );
  const subeler = [{ ...kurum.subeler[0], id: ilkSube.id }];
  for (const sube of kurum.subeler.slice(1)) {
    const [yeni] = await tablo("şube", ADM, "POST", "branches", {
      organization_id: org,
      name: sube.ad,
    });
    subeler.push({ ...sube, id: yeni.id });
  }

  // 2. Dersler ve derslikler.
  const dersAdlari = [
    ...new Set(
      subeler.flatMap(s =>
        s.ogretmen.concat(s.tur === "lgs" ? LGS_DERSLER : [])
      )
    ),
  ];
  const dersler = await tablo(
    "dersler",
    ADM,
    "POST",
    "subjects",
    dersAdlari.map(name => ({ organization_id: org, name }))
  );
  const dersId = Object.fromEntries(dersler.map(d => [d.name, d.id]));
  const sinifSayisi = subeler.reduce((n, s) => n + s.siniflar.length, 0);
  const derslikler = await tablo(
    "derslikler",
    ADM,
    "POST",
    "rooms",
    Array.from({ length: sinifSayisi }, (_, i) => ({
      organization_id: org,
      name: `Derslik ${i + 1}`,
    }))
  );

  // 3. Öğretmenler: yönetici açar (create-member), şubeye bağlı.
  const ogretmenler = [];
  for (const sube of subeler) {
    for (const ders of sube.ogretmen) {
      const ad = adUret();
      const sonuc = await edge(`öğretmen ${ad}`, ADM, "create-member", {
        fullName: ad,
        role: "teacher",
        branchId: subeler.length > 1 ? sube.id : null,
      });
      ogretmenler.push({
        ad,
        ders,
        sube: sube.id,
        uyelik: sonuc.membership_id,
        no: sonuc.login_number,
      });
    }
  }
  log(`${ogretmenler.length} öğretmen açıldı`);

  // 3b. Branşlar (2026-12-06): her öğretmen kendi dersi; matematikçiler
  // geometriyi de verir (bir öğretmenin birden çok branşı olabilir).
  for (const ogretmen of ogretmenler) {
    const branslar = [dersId[ogretmen.ders]];
    if (ogretmen.ders === "Matematik" && dersId.Geometri) {
      branslar.push(dersId.Geometri);
    }
    await rpc(`branş ${ogretmen.ad}`, ADM, "set_teacher_subjects", {
      target_membership_id: ogretmen.uyelik,
      target_subject_ids: branslar.filter(Boolean),
    });
  }

  // 4. Sınıflar, sınıf öğretmenleri, rehber.
  const siniflar = [];
  for (const sube of subeler) {
    const yeni = await tablo(
      "sınıflar",
      ADM,
      "POST",
      "classes",
      sube.siniflar.map(name => ({
        organization_id: org,
        name,
        branch_id: sube.id,
        capacity: kurum.sinifKapasitesi ?? 20,
      }))
    );
    for (const sinif of yeni) siniflar.push({ ...sinif, sube });
  }
  const sinifOgretmeni = [];
  siniflar.forEach((sinif, sira) => {
    // Bir dersin birden çok öğretmeni olabilir (yük profilinde altı); sınıfa
    // her dersten biri düşer.
    const dersleri =
      sinif.sube.tur === "lgs"
        ? LGS_DERSLER
        : [...new Set(sinif.sube.ogretmen)];
    sinif.dersler = [];
    for (const ders of dersleri) {
      const adaylar = ogretmenler.filter(
        o => o.ders === ders && o.sube === sinif.sube.id
      );
      if (adaylar.length === 0) continue;
      // Programda sınıf c, (c mod ders sayısı) aynı olan sınıflarla aynı
      // saatte aynı dersi alır (7. adım). O sınıflar farklı öğretmene düşmeli:
      // sıra ders sayısına bölünür. Eski "sira % adaylar" Y-01 ile Y-31'e aynı
      // öğretmeni veriyordu (T2, 2026-12-13). Tek öğretmenli derste fark yok.
      const ogretmen =
        adaylar[Math.floor(sira / dersleri.length) % adaylar.length];
      sinif.dersler.push({ ders, dersId: dersId[ders], ogretmen });
      sinifOgretmeni.push({
        organization_id: org,
        class_id: sinif.id,
        membership_id: ogretmen.uyelik,
        subject_id: dersId[ders],
      });
    }
    sinif.rehber = sinif.dersler[sira % sinif.dersler.length].ogretmen;
  });
  await tablo(
    "sınıf öğretmenleri",
    ADM,
    "POST",
    "class_teachers",
    sinifOgretmeni
  );
  for (const sinif of siniflar) {
    await tablo("rehber", ADM, "PATCH", `classes?id=eq.${sinif.id}`, {
      mentor_membership_id: sinif.rehber.uyelik,
    });
  }

  // 5. Öğrenci ve veliler: içe aktarma (Excel ekranının RPC'si). 30 öğrenci,
  // iki kardeş çifti ortak veliyle (28 veli), iki öğrenciye ikinci veli: 30.
  const satirlar = [];
  let numara = 1001;
  const toplamOgrenci = kurum.toplamOgrenci ?? 30;
  const sinifBasi = Math.ceil(toplamOgrenci / siniflar.length);
  let telefon = 0;
  const ogrenciPlan = [];
  siniflar.forEach(sinif => {
    const kalan = toplamOgrenci - ogrenciPlan.length;
    const adet = Math.min(sinifBasi, kalan);
    const profiller = karistir(SINIF_PROFILLERI).slice(0, adet);
    for (let i = 0; i < adet; i++) {
      const soyad = sec(SOYAD);
      ogrenciPlan.push({
        sinif,
        profil: profiller[i % profiller.length],
        soyad,
        ad: adUret(soyad),
        no: String(numara++),
      });
    }
  });
  // Kardeşler: aynı soyad, aynı veli telefonu.
  const kardesCiftleri = [
    [0, 1],
    [5, 6],
  ].map(([a, b]) => [ogrenciPlan[a], ogrenciPlan[b]]);
  for (const [a, b] of kardesCiftleri) {
    b.soyad = a.soyad;
    b.ad = adUret(a.soyad);
    b.kardes = a;
  }
  for (const ogrenci of ogrenciPlan) {
    if (ogrenci.kardes) {
      ogrenci.veli = ogrenci.kardes.veli;
      ogrenci.telefon = ogrenci.kardes.telefon;
    } else {
      ogrenci.veli = adUret(ogrenci.soyad);
      ogrenci.telefon = `0500${kurumSira}${String(++telefon).padStart(6, "0")}`;
    }
    satirlar.push({
      full_name: ogrenci.ad,
      student_number: ogrenci.no,
      class_name: ogrenci.sinif.name,
      guardian_name: ogrenci.veli,
      guardian_phone: ogrenci.telefon,
    });
  }
  // İçe aktarma tek seferde en çok 500 satır alır (Excel ekranıyla aynı
  // sınır); yük profilinin 1000 öğrencisi parçalara bölünür. Kardeşler ilk
  // parçada olduğu için ortak veli aynı çağrıda eşleşir. Parça 50: içe
  // aktarma her satırda kurumun bütün velilerini telefon anahtarıyla tarıyor
  // (dizin yok) ve oturum kilidi denetimini satır başına yeniden hesaplıyor;
  // 400 öğrencili kurumda 200 satır 11 sn sürdü, 8 sn sınırına takıldı (T2
  // ölçümü 2026-12-13; düzeltme T3'te).
  for (const parti of parcala(satirlar, 50))
    await rpc("öğrenci içe aktarma", ADM, "import_students", {
      p_organization_id: org,
      p_rows: parti,
      p_dry_run: false,
    });
  // PostgREST bir istekte en çok 1000 satır döndürür (max-rows); 1500
  // öğrencili büyük yük kurumu sayfa sayfa okunur.
  const ogrList = [];
  for (let sayfa = 0; ; sayfa += 1000) {
    const parca = await tablo(
      "öğrenci listesi",
      ADM,
      "GET",
      `students?organization_id=eq.${org}&select=id,student_number&order=id&limit=1000&offset=${sayfa}`
    );
    ogrList.push(...parca);
    if (parca.length < 1000) break;
  }
  const ogrId = Object.fromEntries(ogrList.map(o => [o.student_number, o.id]));
  for (const ogrenci of ogrenciPlan) ogrenci.id = ogrId[ogrenci.no];

  // İkinci veliler (anne ve baba ayrı kayıt).
  for (const ogrenci of [ogrenciPlan[10], ogrenciPlan[20]]) {
    const [veli] = await tablo("ikinci veli", ADM, "POST", "guardians", {
      organization_id: org,
      full_name: adUret(ogrenci.soyad),
      phone: `0500${kurumSira}${String(++telefon).padStart(6, "0")}`,
    });
    await tablo("ikinci veli bağı", ADM, "POST", "student_guardians", {
      organization_id: org,
      student_id: ogrenci.id,
      guardian_id: veli.id,
    });
  }

  // 6. Hesaplar: toplu hesap açma (10'arlı, sırayla — kardeş velisine ikinci
  // hesap açılmaz), sonra bütün hesaplar ortak şifreye.
  const acilan = [];
  for (const parti of parcala(
    ogrenciPlan.map(o => o.id),
    10
  )) {
    const sonuc = await edge("toplu hesap", ADM, "create-members-bulk", {
      studentIds: parti,
      includeGuardians: true,
    });
    acilan.push(...(sonuc.items ?? []).filter(i => i.status === "created"));
  }
  const kimlikler2 = await kullanicilar();
  const numaralar = [
    ...ogretmenler.map(o => o.no),
    ...acilan.map(i => i.login_number),
  ];
  for (const no of numaralar)
    await sifreyiAyarla(kimlikler2.get(girisEpostasi(no)));
  log(
    `${acilan.length} öğrenci/veli hesabı açıldı, ${numaralar.length} hesabın şifresi ayarlandı`
  );

  // 7. Ders programı: aynı saatte iki sınıf aynı dersi almaz (öğretmen çakışmaz).
  // Hafta içi üç, hafta sonu iki ders saati (2026-12-05).
  const program = [];
  siniflar.forEach((sinif, c) => {
    for (let g = 1; g <= 7; g++) {
      const saatler = g <= 5 ? DERS_SAATLERI : DERS_SAATLERI.slice(0, 2);
      saatler.forEach(([bas, son], p) => {
        const d =
          sinif.dersler[
            (g * DERS_SAATLERI.length + p + c) % sinif.dersler.length
          ];
        program.push({
          organization_id: org,
          class_id: sinif.id,
          subject_id: d.dersId,
          membership_id: d.ogretmen.uyelik,
          day_of_week: g,
          starts_at: bas,
          ends_at: son,
          room_id: derslikler[c].id,
        });
      });
    }
  });
  await tablo("ders programı", ADM, "POST", "schedule_entries", program);

  // 8. Yoklama: son 8 haftanın her dersi.
  const gunler = gecmisGunler();
  const sinifOgrencileri = sinif =>
    ogrenciPlan.filter(o => o.sinif.id === sinif.id);
  // Bir riskli öğrenci son hafta üst üste gelmedi.
  const serili = ogrenciPlan.find(o => o.profil === "riskli");
  let yoklamaSayisi = 0;
  for (const sinif of siniflar) {
    const oturumlar = [];
    for (const tarih of gunler) {
      for (const satir of program.filter(
        p => p.class_id === sinif.id && p.day_of_week === haftaninGunu(tarih)
      )) {
        oturumlar.push({
          organization_id: org,
          class_id: sinif.id,
          subject_id: satir.subject_id,
          session_date: tarih,
          starts_at: satir.starts_at,
        });
      }
    }
    const yazilan = [];
    for (const parti of parcala(oturumlar, 200))
      yazilan.push(
        ...(await tablo(
          "yoklama oturumları",
          ADM,
          "POST",
          "attendance_sessions",
          parti
        ))
      );
    for (const oturum of yazilan) {
      const sonHafta = oturum.session_date >= gun(-7);
      await rpc("yoklama", ADM, "record_attendance", {
        target_session_id: oturum.id,
        entries: sinifOgrencileri(sinif).map(o => {
          if (o === serili && sonHafta)
            return { student_id: o.id, status: "absent" };
          const r = rnd();
          const { devam, gec } = PROFILLER[o.profil];
          const status =
            r < devam - gec
              ? "present"
              : r < devam
                ? "late"
                : rnd() < 0.2
                  ? "excused"
                  : "absent";
          return { student_id: o.id, status };
        }),
      });
      yoklamaSayisi++;
    }
  }
  log(`${yoklamaSayisi} ders yoklaması`);

  // 9. Denemeler: şube başına, sınav türüne göre; 6 geçmiş + 1 yaklaşan.
  // Yaklaşan deneme bu haftanın pazarında: "bu haftanın planı" her gün dolu.
  // Son geçmiş denemenin optik cevap kâğıtları da kurulur (sonuçlarla tutarlı)
  // ve girmeyenlerin bir kısmı "girmedi" diye işaretlenir.
  const denemeGunleri = denemeGunleriSec(PROFIL);
  const sonDenemeler = [];
  const girmeyenler = [];
  for (const sube of subeler) {
    const tur = SINAV[sube.tur];
    const subeOgrencileri = ogrenciPlan.filter(
      o => o.sinif.sube.id === sube.id
    );
    for (let k = 0; k <= denemeGunleri.length; k++) {
      const gecmis = k < denemeGunleri.length;
      const [deneme] = await tablo("deneme", ADM, "POST", "exams", {
        organization_id: org,
        class_id: null,
        branch_id: subeler.length > 1 ? sube.id : null,
        name: `${tur.ad} ${k + 1}${subeler.length > 1 ? ` (${sube.ad})` : ""}`,
        exam_date: gecmis ? gun(denemeGunleri[k]) : haftaGunu(7),
        net_penalty: tur.ceza,
      });
      const bolumler = await tablo(
        "deneme bölümleri",
        ADM,
        "POST",
        "exam_sections",
        tur.bolumler.map(([name, question_count, ders], position) => ({
          organization_id: org,
          exam_id: deneme.id,
          subject_id: dersId[ders] ?? null,
          name,
          question_count,
          position: position + 1,
        }))
      );
      if (!gecmis) continue;
      const sonDeneme = k === denemeGunleri.length - 1;
      const siklar = sube.tur === "lgs" ? "ABCD" : "ABCDE";
      const anahtarlar = sonDeneme
        ? bolumler.map(bolum => ({
            section_id: bolum.id,
            answers: Array.from({ length: bolum.question_count }, () =>
              sec([...siklar])
            ).join(""),
          }))
        : [];
      const kagitlar = [];
      const girdiler = [];
      for (const o of subeOgrencileri) {
        if (rnd() < (o.profil === "riskli" ? 0.25 : 0.05)) {
          // denemeye girmedi
          if (k >= denemeGunleri.length - 2)
            girmeyenler.push({ sinav: deneme.id, ogrenci: o });
          continue;
        }
        o.taban ??= aralik(...PROFILLER[o.profil].oran);
        // Denemenin ortak sapması küçük tutulur; büyük olursa iki deneme
        // arasındaki fark yapay bir "düşüş" gibi okunur.
        const sapma = aralik(-0.025, 0.025);
        for (const bolum of bolumler) {
          const oran = sinirla(
            o.taban +
              PROFILLER[o.profil].egilim * (k - 2.5) +
              sapma +
              aralik(-0.03, 0.03),
            0.05,
            0.98
          );
          const correct = Math.round(bolum.question_count * oran);
          const wrong = Math.round(
            (bolum.question_count - correct) * aralik(0.2, 0.55)
          );
          girdiler.push({
            student_id: o.id,
            section_id: bolum.id,
            correct,
            wrong,
          });
          if (sonDeneme) {
            const anahtar = anahtarlar.find(a => a.section_id === bolum.id);
            kagitlar.push({
              student_id: o.id,
              section_id: bolum.id,
              answers: cevapKagidi(anahtar.answers, correct, wrong, siklar),
            });
          }
        }
      }
      // Parça 500: bildirim ve net hesabı her bölüm satırında ayrı tetikleniyor;
      // 1000 öğrencilik deneme (4000 satır) tek çağrıda 11,4 sn sürdü, 8 sn
      // sınırına takıldı (T2 ölçümü 2026-12-13; düzeltme T3'te). Küçük
      // kurumlarda tek parça, davranış aynı.
      for (const parca of parcala(girdiler, 500))
        await rpc("deneme netleri", ADM, "record_exam_section_results", {
          target_exam_id: deneme.id,
          entries: parca,
        });
      if (sonDeneme) {
        for (const parca of parcala(kagitlar, 500))
          await rpc("optik cevap kâğıtları", ADM, "record_exam_answer_sheets", {
            target_exam_id: deneme.id,
            answer_keys: anahtarlar,
            sheets: parca,
          });
        sonDenemeler.push({ sinav: deneme, bolumler, anahtarlar, kagitlar });
      }
    }
  }
  const nedenler = ["Sağlık raporu", "Ailevi mazeret", null];
  for (const [i, { sinav, ogrenci }] of girmeyenler.entries())
    await rpc("sınava girmedi", ADM, "mark_exam_absent", {
      p_exam_id: sinav,
      p_student_id: ogrenci.id,
      p_reason: nedenler[i % nedenler.length],
    });

  // 10. Okul sınavları (yazılı, tek puan): her sınıfa iki ders; üçüncü ders
  // için bu hafta (en erken bugün) bir yazılı, sonucu henüz girilmemiş.
  for (const sinif of siniflar) {
    const d3 = sinif.dersler[2 % sinif.dersler.length];
    await tablo("bu haftanın yazılısı", ADM, "POST", "exams", {
      organization_id: org,
      class_id: sinif.id,
      subject_id: d3.dersId,
      name: `${d3.ders} 2. Yazılı`,
      exam_date: enGec(bugun, haftaGunu(3)),
      max_score: 100,
    });
    for (const [d, fark] of [
      [sinif.dersler[0], -24],
      [sinif.dersler[1], -12],
    ]) {
      const [yazili] = await tablo("yazılı", ADM, "POST", "exams", {
        organization_id: org,
        class_id: sinif.id,
        subject_id: d.dersId,
        name: `${d.ders} 1. Yazılı`,
        exam_date: gun(fark),
        max_score: 100,
      });
      await rpc("yazılı notları", ADM, "record_exam_results", {
        target_exam_id: yazili.id,
        entries: sinifOgrencileri(sinif).map(o => ({
          student_id: o.id,
          score: Math.round(
            sinirla((o.taban ?? 0.5) * 100 + aralik(-12, 12), 5, 100)
          ),
        })),
      });
    }
  }

  // 11. Ödevler: sınıf başına 12 geçmiş (teslimleri işaretlenmiş) + 2 yaklaşan.
  for (const sinif of siniflar) {
    const odevler = await tablo(
      "ödevler",
      ADM,
      "POST",
      "homework_assignments",
      Array.from({ length: 14 }, (_, i) => {
        const d = sinif.dersler[i % sinif.dersler.length];
        return {
          organization_id: org,
          class_id: sinif.id,
          subject_id: d.dersId,
          title: `${d.ders} çalışma föyü ${i + 1}`,
          description: "Föydeki soruları çözüp derse getirin.",
          assigned_on: i < 12 ? gun(-55 + i * 4) : bugun,
          // Yaklaşan ikisi bu haftanın çarşamba ve cuma günü (geçtiyse bugün).
          due_date:
            i < 12
              ? gun(-50 + i * 4)
              : enGec(bugun, haftaGunu(i === 12 ? 3 : 5)),
        };
      })
    );
    for (const odev of odevler.slice(0, 12)) {
      const teslimler = sinifOgrencileri(sinif)
        .filter(o => rnd() < PROFILLER[o.profil].odev)
        .map(o => ({
          organization_id: org,
          homework_id: odev.id,
          student_id: o.id,
        }));
      if (teslimler.length)
        await tablo(
          "ödev teslimleri",
          ADM,
          "POST",
          "homework_submissions",
          teslimler
        );
      await tablo(
        "teslimler işaretlendi",
        ADM,
        "PATCH",
        `homework_assignments?id=eq.${odev.id}`,
        {
          submissions_recorded_at: new Date().toISOString(),
        }
      );
    }
  }

  // 12. Ödeme planları: 6 aylık taksit, geçmiş taksitler profile göre ödenmiş.
  for (const o of ogrenciPlan) {
    const ucreti = SINAV[o.sinif.sube.tur].ucret;
    const plan = await rpc("ödeme planı", ADM, "save_payment_plan", {
      p_organization_id: org,
      p_plan_id: null,
      p_student_id: o.id,
      p_name: "Yıllık kayıt",
      p_total_amount: ucreti,
      p_installments: Array.from({ length: 6 }, (_, i) => ({
        due_date: gun(-75 + i * 30),
        amount: ucreti / 6,
      })),
    });
    const planId = typeof plan === "string" ? plan : plan?.id;
    const taksitler = await tablo(
      "taksitler",
      ADM,
      "GET",
      `installments?plan_id=eq.${planId}&order=sequence_no&select=id,due_date`
    );
    // Ödeme vade gününde ya da birkaç gün sonra yapılmış sayılır (GH2,
    // 2026-12-07): Genel Bakış'taki aylık tahsilat grafiği gerçekçi dağılsın.
    const odenen = taksitler.filter(
      t => t.due_date < bugun && rnd() < PROFILLER[o.profil].odeme
    );
    // Gecikme rastgele üreticiden çekilmez: sonraki adımların verisi değişmesin.
    for (const [i, t] of odenen.entries()) {
      const gecikme = (o.ad.length + i * 2) % 6;
      let gunu = new Date(`${t.due_date}T10:00:00+03:00`);
      gunu.setUTCDate(gunu.getUTCDate() + gecikme);
      // Son taksit son birkaç günde ödenmiş (GH3): "bu ay / bu hafta tahsil
      // edilen" kartları demoda sıfır görünmesin.
      if (i === odenen.length - 1) {
        gunu = new Date(Date.now() - (o.ad.length % 4) * 86_400_000);
      }
      await tablo("ödenen taksit", ADM, "PATCH", `installments?id=eq.${t.id}`, {
        paid_at: new Date(Math.min(gunu.getTime(), Date.now())).toISOString(),
      });
    }
  }

  // 13. Duyurular: genel, tarihli (sınav, etkinlik, toplantı), sınıfa özel.
  const ilkSinif = siniflar[0];
  const duyurular = [
    {
      organization_id: org,
      title: "Kayıt yenileme dönemi başladı",
      body: "Gelecek dönem kayıt yenilemeleri ay sonuna kadar sekreterlikten yapılabilir.",
      audience: "all",
      kind: "general",
    },
    {
      organization_id: org,
      title: "Veli toplantısı",
      body: "Dönem değerlendirmesi için veli toplantısı yapılacaktır.",
      audience: "guardians",
      kind: "meeting",
      event_date: enGec(bugun, haftaGunu(5)),
    },
    {
      organization_id: org,
      title: `${SINAV[subeler[0].tur].ad} ${denemeGunleri.length + 1}`,
      body: "Deneme sabah 09.30'da başlayacaktır; kalem ve silgi getirmeyi unutmayın.",
      audience: "all",
      kind: "exam",
      event_date: haftaGunu(7),
    },
    {
      organization_id: org,
      title: "Bahar şenliği",
      body: "Bütün öğrencilerimiz ve velilerimiz davetlidir.",
      audience: "all",
      kind: "event",
      event_date: gun(12),
    },
    {
      organization_id: org,
      class_id: ilkSinif.id,
      title: `${ilkSinif.name}: etüt saati değişti`,
      body: "Perşembe etüdü 16.00'ya alındı.",
      audience: "students",
      kind: "general",
    },
  ];
  await tablo(
    "duyurular",
    ADM,
    "POST",
    "daily_feed_posts",
    duyurular.map(d => ({ class_id: null, event_date: null, ...d }))
  );

  // 14. Hedefler: yönetici bazı öğrencilere toplam ve ders hedefi koyar.
  const hedefler = [];
  for (const o of ogrenciPlan.filter((_, i) => i % 3 === 0)) {
    const soruSayisi = SINAV[o.sinif.sube.tur].bolumler.reduce(
      (n, [, q]) => n + q,
      0
    );
    hedefler.push({
      organization_id: org,
      student_id: o.id,
      subject_id: null,
      // Hedef öğrencinin seviyesinin biraz üstünde: fark 2–10 net.
      target_net: Math.round(
        soruSayisi * sinirla((o.taban ?? 0.5) + aralik(0.02, 0.08), 0.1, 0.95)
      ),
    });
    hedefler.push({
      organization_id: org,
      student_id: o.id,
      subject_id: dersId.Matematik,
      target_net: Math.round(
        SINAV[o.sinif.sube.tur].bolumler.find(
          ([, , ders]) => ders === "Matematik"
        )[1] * sinirla((o.taban ?? 0.5) + aralik(0.03, 0.1), 0.1, 0.95)
      ),
    });
  }
  await tablo("hedefler", ADM, "POST", "student_targets", hedefler);

  // 15. Öğretmen ve veli oturumu: takip notları ve veli sorusu.
  const ogretmen = ilkSinif.rehber;
  const T = await girisYap(`${kurum.ad} öğretmen`, girisEpostasi(ogretmen.no));
  const notlar = sinifOgrencileri(ilkSinif)
    .filter(o => o.profil === "riskli")
    .flatMap(o => [
      {
        organization_id: org,
        student_id: o.id,
        kind: "observation",
        occurred_on: gun(-9),
        body: "Derste dikkati dağınık; son iki ödevi getirmedi.",
      },
      {
        organization_id: org,
        student_id: o.id,
        kind: "guardian_meeting",
        occurred_on: gun(-2),
        body: "Veliyle görüşüldü; devamsızlık konusunda birlikte takip kararı alındı.",
      },
    ]);
  if (notlar.length)
    await tablo("takip notları", T, "POST", "student_followup_notes", notlar);

  const [kardesA] = kardesCiftleri[0];
  // Kardeşlerin ortak velisi: hesap, toplu açmada hangi kardeşin partisinde
  // açıldıysa onun adını taşır; kayıttan bulunur.
  const [bag] = await tablo(
    "kardeş velisi",
    ADM,
    "GET",
    `student_guardians?student_id=eq.${kardesA.id}&select=guardian_id`
  );
  const veliHesap = acilan.find(
    i => i.kind === "guardian" && i.recordId === bag.guardian_id
  );
  if (!veliHesap) throw new TohumHatasi("kardeş velisinin hesabı bulunamadı");
  const V = await girisYap(
    `${kurum.ad} veli`,
    girisEpostasi(veliHesap.login_number)
  );
  // Birebir mesajlaşma kalktı (U6, 2026-12-05): veli maskottan kuruma sorar.
  await rpc("veli sorusu", V, "ask_question", {
    question_target: "institution",
    teacher_membership_id: null,
    question_body:
      "Merhaba, çocuğumun son denemesi hakkında rehber öğretmenle görüşebilir miyiz?",
  });

  const ogrenciHesap = acilan.find(
    i => i.kind === "student" && i.fullName === kardesA.ad
  );

  // 16. Demoda boş kalan özellikler (2026-12-05): Gün Planı görevleri ve
  // takvim, ders programı şablonu, vekil öğretmen, optik şablon, yanlış soru
  // defteri, ödev eki, takip eşikleri, SSS ve maskot soruları.
  await ozellikleriKur({
    org,
    ADM,
    log,
    siniflar,
    ogretmenler,
    kartOgretmen: ogretmenler[0],
    defterler: kardesCiftleri[0].map(k => ({
      ogrenci: k,
      no: acilan.find(i => i.kind === "student" && i.fullName === k.ad)
        ?.login_number,
    })),
    sonDenemeler,
  });

  // 17. Görüşme haftası (GH1, 2026-12-07): kaynaklar, formlar ve yanıtları,
  // çevrim içi ders, öğretmen uygunluğu, haftalık ders saatleri.
  await gorusmeVerisiniKur({
    org,
    ADM,
    log,
    siniflar,
    ogretmenler,
    kartOgretmen: ogretmenler[0],
    kurumSira,
    kartOgrenciNo: ogrenciHesap?.login_number ?? null,
  });
  hesapDefteri.push(
    [
      kurum.ad,
      `Öğretmen (${ogretmen.ders}, rehber ${ilkSinif.name})`,
      ogretmen.ad,
      ogretmen.no,
    ],
    [
      kurum.ad,
      "Öğrenci (kardeşli)",
      kardesA.ad,
      ogrenciHesap?.login_number ?? "?",
    ],
    [kurum.ad, "Veli (iki çocuk)", veliHesap.fullName, veliHesap.login_number]
  );
  log("tamam");
}

// --- Ana akış ----------------------------------------------------------------

async function tohumla() {
  for (const kurum of KURUMLAR) {
    if (await kurumVarMi(kurum.kisaAd)) {
      console.log(
        `[tohum] "${kurum.kisaAd}" zaten var; hiçbir şey yazılmadı. Sıfırdan kurmak için: supabase db reset && pnpm yerel:tohum:coklu`
      );
      return;
    }
  }
  const baslangic = Date.now();
  const OP = await operatoruHazirla();
  for (const [sira, kurum] of KURUMLAR.entries())
    await kurumKur(OP, kurum, sira + 1);

  console.log(
    `\n[tohum] ${KURUMLAR.length} kurum kuruldu (${Math.round((Date.now() - baslangic) / 1000)} sn). Örnek girişler:\n`
  );
  console.log(`  ${"Platform operatörü".padEnd(52)} ${OPERATOR_EPOSTA}`);
  for (const [kurum, rol, ad, no] of hesapDefteri)
    console.log(`  ${`${kurum} · ${rol}`.padEnd(52)} ${no}  ${ad}`);
  console.log(
    `\n  Şifre hepsinde aynı: ${process.env.ORBIT_YEREL_SIFRE ? "ORBIT_YEREL_SIFRE'de verdiğiniz değer" : "README → Yerel kurulum"}. Bütün hesaplar yönetici ekranındaki listelerde.`
  );

  if (process.env.ORBIT_DEMO_TOHUM === "1") {
    await operatoruKilitle();
    console.log("[tohum] Demo: operatör şifresi rastgele yapıldı.");
  }

  mkdirSync("temp", { recursive: true });
  writeFileSync(
    "temp/ornek-hesaplar.json",
    JSON.stringify(
      hesapDefteri.map(([kurum, rol, ad, no]) => ({ kurum, rol, ad, no })),
      null,
      2
    )
  );
}

try {
  await tohumla();
} catch (error) {
  if (error instanceof TohumHatasi) {
    console.error(`[tohum] Durdu — ${error.message}`);
    console.error(
      "Yarım kalan veriyi temizlemek için: supabase db reset, sonra yeniden pnpm yerel:tohum:coklu."
    );
    process.exit(1);
  }
  throw error;
}
