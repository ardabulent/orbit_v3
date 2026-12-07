// Örnek verinin "görüşme haftası" adımı (GH1, kurum sahibi 2026-12-07:
// "sistem daha profesyonel ve tam görünsün"). 2026-12-06'dan sonra gelen
// özellikler demoda boş kalmasın:
//   - Kaynaklar (U4): sınıflara PDF föyler (kapalı depo, yalnız sınıf görür)
//   - Formlar (U5): bursluluk, ön kayıt ve memnuniyet anketi, yanıtlarıyla
//   - Çevrim içi ders (U1): hafta sonu derslerine bağlantı, öğretmen odası
//   - Öğretmen uygunluğu (U2), ders saati çizelgesi ve sınıfların haftalık
//     ders saatleri (U3); kurulum sihirbazı 10/10
//
// Yazma yolları uygulamanınkiyle aynıdır (aynı RPC'ler, aynı rol oturumları).
// Tek fark form yanıtları: ziyaretçinin yolu robot doğrulamalı sunucu
// fonksiyonudur; tohum aynı veritabanı fonksiyonunu (`internal_submit_form`)
// servis anahtarıyla, her yanıt için ayrı kaynakla çağırır.

import {
  API_URL,
  ANON_KEY,
  cagir,
  girisEpostasi,
  girisYap,
  rpc,
  servis,
  tablo,
} from "./ortak.mjs";
import { createHash } from "node:crypto";
import { ornekPdf } from "./ornek-pdf.mjs";

const FOYLER = [
  ["Konu özeti föyü", "ORBIT - konu ozeti foyu"],
  ["Haftalık tekrar testi", "ORBIT - haftalik tekrar testi"],
];

// Gerçek kişi değil; demo için üretilmiş adlar ve 555'li numaralar.
const BASVURANLAR = [
  ["Ece Yalın", "Meral Yalın", "5551002031"],
  ["Kerem Aksoy", "Hakan Aksoy", "5551002032"],
  ["Defne Uçar", "Selin Uçar", "5551002033"],
  ["Mert Kılınç", "Oya Kılınç", "5551002034"],
  ["Zeynep Tan", "Murat Tan", "5551002035"],
  ["Arda Soylu", "Gül Soylu", "5551002036"],
];
const ON_KAYIT = [
  ["Elif Duman", "Serkan Duman", "5551002041", "YKS Sayısal", ""],
  [
    "Can Er",
    "Aylin Er",
    "5551002042",
    "LGS",
    "Hafta sonu grubunu tercih ediyoruz.",
  ],
  ["Nil Avcı", "Tolga Avcı", "5551002043", "YKS Eşit Ağırlık", ""],
  ["Yusuf Koç", "Derya Koç", "5551002044", "Ara sınıf", "Burs imkânı var mı?"],
];
const ANKET_ONERILERI = [
  "Deneme sonuçları çok hızlı geliyor, teşekkürler.",
  "Veli toplantıları biraz daha sık olabilir.",
  "",
  "Etüt saatleri artırılabilir.",
  "",
  "Öğretmenlerimiz çok ilgili.",
];

function servisRpc(adim, fonksiyon, argumanlar) {
  return cagir(adim, `${API_URL}/rest/v1/rpc/${fonksiyon}`, {
    method: "POST",
    headers: servis(),
    body: JSON.stringify(argumanlar),
  });
}

export async function gorusmeVerisiniKur({
  org,
  ADM,
  log,
  siniflar,
  ogretmenler,
  kartOgretmen,
  kurumSira,
  kartOgrenciNo,
}) {
  const T = await girisYap("kart öğretmeni", girisEpostasi(kartOgretmen.no));

  // 0. Ders saati çizelgesi (Ayarlar → Ders saatleri): tohumun programıyla
  // aynı (09:00'dan 40 dakikalık üç ders, 20 dakika teneffüs, yedi gün).
  // Kurulum sihirbazının son adımı da tamamlanmış görünür.
  await rpc("ders saati çizelgesi", ADM, "set_lesson_timetable", {
    target_organization_id: org,
    target_days: [1, 2, 3, 4, 5, 6, 7],
    target_first_starts_at: "09:00",
    target_lesson_minutes: 40,
    target_break_minutes: 20,
    target_lessons_per_day: 3,
  });

  // 1. Kaynaklar: her sınıfa iki PDF föy (kart öğretmeninin sınıflarında
  // öğretmen yükler, diğerlerinde yönetici).
  let kaynak = 0;
  for (const sinif of siniflar.slice(0, 4)) {
    const ogretmenin = sinif.dersler.find(d => d.ogretmen === kartOgretmen);
    const [jeton, ders] = ogretmenin
      ? [T, ogretmenin.dersId]
      : [ADM, sinif.dersler[0]?.dersId ?? null];
    for (const [baslik, satir] of FOYLER) {
      const dosya = ornekPdf([satir, "Bu dosya demo icin uretildi."]);
      const yol = `${org}/${sinif.id}/${crypto.randomUUID()}.pdf`;
      await cagir(
        "kaynak yükleme",
        `${API_URL}/storage/v1/object/class-files/${yol}`,
        {
          method: "POST",
          headers: {
            apikey: ANON_KEY,
            Authorization: `Bearer ${jeton}`,
            "Content-Type": "application/pdf",
          },
          body: dosya,
        }
      );
      await rpc("kaynak", jeton, "add_class_file", {
        target_class_id: sinif.id,
        resource_title: baslik,
        object_path: yol,
        original_name: `${baslik}.pdf`,
        target_subject_id: ders,
      });
      kaynak++;
    }
  }

  // 2. Formlar: üç şablon yayında, yanıtlarıyla.
  const formlar = {};
  for (const [sablon, baslik, aciklama, alanlar] of FORM_TANIMLARI) {
    const id = await rpc(`form ${baslik}`, ADM, "save_form", {
      target_organization_id: org,
      target_form_id: null,
      form_template: sablon,
      form_title: baslik,
      form_description: aciklama,
      form_fields: alanlar,
    });
    await rpc(`form yayını ${baslik}`, ADM, "set_form_status", {
      target_form_id: id,
      new_status: "open",
    });
    formlar[sablon] = { id, anahtar: null };
  }
  // `forms` kilitli tablo: anahtar yöneticinin listesinden okunur.
  const liste = await rpc("form listesi", ADM, "forms_of", {
    target_organization_id: org,
  });
  for (const f of liste) {
    if (formlar[f.template]) formlar[f.template].anahtar = f.public_key;
  }

  let yanit = 0;
  const gonder = async (sablon, cevaplar) => {
    const [sonuc] = await servisRpc("form yanıtı", "internal_submit_form", {
      form_key: formlar[sablon].anahtar,
      form_answers: cevaplar,
      consent: true,
      request_source: createHash("sha256")
        .update(`tohum-${kurumSira}-${sablon}-${yanit}`)
        .digest("hex"),
      request_source_known: true,
    });
    if (sonuc?.status !== "ok") {
      throw new Error(`form yanıtı: ${sonuc?.status} ${sonuc?.message ?? ""}`);
    }
    yanit++;
  };
  const kademe = kurumSira === 3 ? ["7", "8"] : ["11", "12", "Mezun"];
  for (const [i, [ogr, veli, tel]] of BASVURANLAR.entries()) {
    await gonder("scholarship", {
      ogrenci: ogr,
      kademe: kademe[i % kademe.length],
      okul: i % 2 ? "Cumhuriyet Anadolu Lisesi" : "",
      veli,
      veli_tel: tel,
      oturum: i % 2 ? "Pazar 10.00" : "Cumartesi 10.00",
    });
  }
  for (const [ogr, veli, tel, program, not] of ON_KAYIT) {
    await gonder("pre_registration", {
      ogrenci: ogr,
      kademe: kademe[0],
      program,
      veli,
      veli_tel: tel,
      ...(not ? { not } : {}),
    });
  }
  for (let i = 0; i < 14; i++) {
    const puan = n => String(Math.max(1, Math.min(5, n)));
    await gonder("survey", {
      genel: puan(5 - (i % 4 === 3 ? 2 : i % 3 === 2 ? 1 : 0)),
      ogretmen: puan(5 - (i % 5 === 4 ? 1 : 0)),
      iletisim: puan(4 - (i % 4 === 1 ? 1 : 0) + (i % 3 === 0 ? 1 : 0)),
      ...(ANKET_ONERILERI[i % ANKET_ONERILERI.length]
        ? { oneri: ANKET_ONERILERI[i % ANKET_ONERILERI.length] }
        : {}),
    });
  }
  // Durumlar: bursluluk başvurularının bir kısmı incelenmiş, biri kabul.
  const burslar = await rpc("bursluluk yanıtları", ADM, "form_responses_of", {
    target_form_id: formlar.scholarship.id,
  });
  const durumlar = ["accepted", "reviewing", "reviewing", "rejected"];
  for (const [i, durum] of durumlar.entries()) {
    if (!burslar[i]) break;
    await rpc("başvuru durumu", ADM, "set_form_response_status", {
      target_response_id: burslar[i].id,
      new_status: durum,
    });
  }

  // 3. Çevrim içi ders: ilk sınıfın hafta sonu dersleri çevrim içi; kart
  // öğretmeninin kişisel odası. Bağlantılar örnektir.
  const haftaSonu = await tablo(
    "hafta sonu dersleri",
    ADM,
    "GET",
    `schedule_entries?class_id=eq.${siniflar[0].id}&day_of_week=gte.6&select=id`
  );
  for (const [i, ders] of haftaSonu.entries()) {
    await rpc("çevrim içi ders", ADM, "set_online_lesson_link", {
      target_entry_id: ders.id,
      url: `https://meet.google.com/orb-${String(kurumSira)}${i}x-dmo`,
    });
  }
  await rpc("öğretmen odası", ADM, "set_online_teacher_room", {
    target_membership_id: kartOgretmen.uyelik,
    url: `https://zoom.us/j/55510${kurumSira}2026`,
  });

  // 4. Öğretmen uygunluğu: üç öğretmen bazı saatlerde "uygun değilim".
  const notlar = ["Okul görevi", "Yüksek lisans dersi", "Kişisel"];
  for (const [i, ogretmen] of ogretmenler.slice(1, 4).entries()) {
    await rpc("uygunluk", ADM, "add_teacher_unavailability", {
      target_membership_id: ogretmen.uyelik,
      target_day: 2 + i,
      target_starts: "08:00",
      target_ends: "12:00",
      target_note: notlar[i],
    });
  }

  // 5. Haftalık ders saatleri: bugünkü programdan (oluşturucu dolu açılsın).
  for (const sinif of siniflar) {
    const dersler = await tablo(
      "sınıf programı",
      ADM,
      "GET",
      `schedule_entries?class_id=eq.${sinif.id}&select=subject_id`
    );
    const sayim = new Map();
    for (const d of dersler) {
      sayim.set(d.subject_id, (sayim.get(d.subject_id) ?? 0) + 1);
    }
    for (const [dersId, saat] of sayim) {
      await rpc("haftalık saat", ADM, "set_class_weekly_hours", {
        target_class_id: sinif.id,
        target_subject_id: dersId,
        target_hours: saat,
      });
    }
  }

  // 6. "Sınavım" (GH8): kart öğrencisi hazırlandığı sınavı ve hedefini yazar;
  // hedef son denemesinin biraz üstünde (kart "hedefe kalan net" göstersin).
  if (kartOgrenciNo) {
    const S = await girisYap("kart öğrencisi", girisEpostasi(kartOgrenciNo));
    const [ogr] = await tablo(
      "kart öğrencisi",
      S,
      "GET",
      "students?select=id&limit=1"
    );
    const kart = await rpc("sınavım", S, "exam_goal_of", {
      target_student_id: ogr.id,
    });
    const son = kart?.recent?.at(-1)?.net;
    const lgs = kurumSira === 3;
    const yil = new Date(Date.now()).getUTCFullYear() + 1;
    await rpc("sınavım", S, "save_my_exam_goal", {
      target_exam_type: lgs ? "LGS" : "YKS",
      target_exam_name: lgs ? null : "Sayısal",
      target_exam_date: lgs ? `${yil}-06-13` : `${yil}-06-19`,
      school: lgs ? "İstanbul Erkek Lisesi" : "Orta Doğu Teknik Üniversitesi",
      program: lgs ? null : "Bilgisayar Mühendisliği",
      goal_net: son ? Math.min(200, Math.ceil(Number(son) + 12)) : null,
    });
  }

  log(
    `  görüşme verisi: ${kaynak} kaynak, 3 form ve ${yanit} yanıt, ${haftaSonu.length} çevrim içi ders, 3 uygunluk`
  );
}

// Formlar: alan kimlikleri uygulamanın şablonlarıyla aynı
// (`client/src/education/formService.ts` TEMPLATES).
const KADEMELER = ["5", "6", "7", "8", "9", "10", "11", "12", "Mezun"];
const FORM_TANIMLARI = [
  [
    "scholarship",
    "Bursluluk sınavı başvurusu",
    "Bursluluk sınavımıza katılmak için formu doldurun. Sınav yeri ve saati telefonla bildirilecektir.",
    [
      {
        id: "ogrenci",
        label: "Öğrencinin adı soyadı",
        type: "short_text",
        required: true,
      },
      {
        id: "kademe",
        label: "Sınıf kademesi",
        type: "choice",
        required: true,
        options: KADEMELER,
      },
      { id: "okul", label: "Okulu", type: "short_text", required: false },
      {
        id: "veli",
        label: "Velinin adı soyadı",
        type: "short_text",
        required: true,
      },
      { id: "veli_tel", label: "Veli telefonu", type: "phone", required: true },
      {
        id: "oturum",
        label: "Tercih edilen sınav oturumu",
        type: "choice",
        required: true,
        options: ["Cumartesi 10.00", "Pazar 10.00"],
      },
    ],
  ],
  [
    "pre_registration",
    "Ön kayıt",
    "Ön kayıt için bilgilerinizi bırakın; sizi arayalım.",
    [
      {
        id: "ogrenci",
        label: "Öğrencinin adı soyadı",
        type: "short_text",
        required: true,
      },
      {
        id: "kademe",
        label: "Sınıf kademesi",
        type: "choice",
        required: true,
        options: KADEMELER,
      },
      {
        id: "program",
        label: "İlgilendiği program",
        type: "choice",
        required: false,
        options: [
          "LGS",
          "YKS Sayısal",
          "YKS Eşit Ağırlık",
          "YKS Sözel",
          "Ara sınıf",
        ],
      },
      {
        id: "veli",
        label: "Velinin adı soyadı",
        type: "short_text",
        required: true,
      },
      { id: "veli_tel", label: "Veli telefonu", type: "phone", required: true },
      {
        id: "not",
        label: "Eklemek istedikleriniz",
        type: "long_text",
        required: false,
      },
    ],
  ],
  [
    "survey",
    "Veli memnuniyet anketi",
    "Görüşleriniz bizim için değerli. Anket isimsizdir.",
    [
      {
        id: "genel",
        label: "Kurumumuzdan genel memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "ogretmen",
        label: "Öğretmenlerimizden memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "iletisim",
        label: "Kurumla iletişimden memnuniyetiniz",
        type: "rating",
        required: true,
      },
      {
        id: "oneri",
        label: "Önerileriniz",
        type: "long_text",
        required: false,
      },
    ],
  ],
];
