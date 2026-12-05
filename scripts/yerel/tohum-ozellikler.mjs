// Örnek verinin "boş kalan özellikler" adımı (A2, kurum sahibi isteği
// 2026-12-05: "mümkün olan her kısım kullanılsın ki demo kullanıcısı sistemin
// özelliklerini görebilsin").
//
// `yerel-tohum-coklu.mjs` her kurum için çağırır; demo sitesinin kart
// hesaplarına (yönetici, ilk öğretmen, kardeşli öğrenci) görünen veriyi kurar:
// Gün Planı görevleri ve takvim, ders programı şablonu, vekil öğretmen, optik
// form şablonu, yanlış soru defteri, ödev eki, takip eşikleri, öğretmen
// mesajları. Tarihler kurulum gününe göredir; demo her gece yeniden kurulduğu
// için "bugün" ve "bu hafta" her sabah doludur.
//
// Yazma yolları uygulamanınkiyle aynıdır (aynı tablolar, aynı RPC'ler, aynı
// rol oturumları); ekranın yapamayacağı bir şey yazılmaz.

import {
  API_URL,
  ANON_KEY,
  bugun,
  cagir,
  girisEpostasi,
  girisYap,
  gun,
  haftaGunu,
  rpc,
  tablo,
} from "./ortak.mjs";
import { ornekPdf } from "./ornek-pdf.mjs";

const saat = (tarih, ss) => `${tarih}T${ss}:00+03:00`;

const KONULAR = {
  Matematik: ["Problemler", "Fonksiyonlar", "Üslü sayılar"],
  Geometri: ["Üçgenler", "Çember"],
  Fizik: ["Kuvvet ve hareket", "Elektrik"],
  Kimya: ["Mol kavramı", "Asit ve bazlar"],
  Biyoloji: ["Hücre", "Kalıtım"],
  Türkçe: ["Paragraf", "Dil bilgisi"],
  Tarih: ["Osmanlı kuruluş dönemi"],
  Coğrafya: ["İklim bilgisi"],
  "Fen Bilimleri": ["Basınç", "DNA ve genetik kod"],
};
const konuOf = (ders, i) => {
  const liste = KONULAR[ders] ?? ["Genel tekrar"];
  return liste[i % liste.length];
};

export async function ozellikleriKur({
  org,
  ADM,
  log,
  siniflar,
  ogretmenler,
  kartOgretmen,
  defterler,
  sonDenemeler,
}) {
  const [yonetici] = await tablo(
    "yönetici üyeliği",
    ADM,
    "GET",
    `organization_memberships?organization_id=eq.${org}&role=eq.admin&select=id&order=created_at&limit=1`
  );
  const T = await girisYap("kart öğretmeni", girisEpostasi(kartOgretmen.no));

  // Gün Planı: yönetici ve kart öğretmeninin görevleri ve takvimi.
  const simdi = new Date().toISOString();
  const gorev = (owner, [title, status, priority, label, due_on, extra]) => ({
    organization_id: org,
    owner_membership_id: owner,
    title,
    // "Bitti" doğrudan yazılamaz (tamamlanma zamanı yalnız güncellemeyle,
    // uygulamadaki gibi): önce planlı yazılır, sonra bitirilir.
    status: status === "done" ? "planned" : status,
    priority,
    label,
    due_on,
    due_time: null,
    estimated_minutes: null,
    ...extra,
  });
  const gorevleriYaz = async (adim, jeton, owner, liste) => {
    const yazilan = await tablo(
      adim,
      jeton,
      "POST",
      "tasks",
      liste.map(g => gorev(owner, g))
    );
    const biten = liste.filter(g => g[1] === "done").map(g => g[0]);
    for (const satir of yazilan.filter(y => biten.includes(y.title)))
      await tablo(adim, jeton, "PATCH", `tasks?id=eq.${satir.id}`, {
        status: "done",
        completed_at: simdi,
      });
  };
  // PostgREST toplu yazmada bütün satırlar aynı sütunları taşımalı.
  const takvim = olay => ({ subtitle: null, ends_at: null, ...olay });
  await gorevleriYaz("yönetici görevleri", ADM, yonetici.id, [
    [
      "Veli toplantısı sunumunu hazırla",
      "today",
      "high",
      "parent_meeting",
      bugun,
      { due_time: "14:00", estimated_minutes: 45 },
    ],
    [
      "Geciken taksitler için velileri ara",
      "focus",
      "high",
      "enrollment",
      bugun,
      { estimated_minutes: 60 },
    ],
    [
      "Deneme salon ve gözetmen planı",
      "planned",
      "normal",
      "exam",
      haftaGunu(6),
      {},
    ],
    [
      "Yeni kayıt görüşmesi",
      "planned",
      "low",
      "enrollment",
      gun(2),
      { due_time: "11:00" },
    ],
    ["Geçen haftanın raporunu incele", "done", "normal", "report", gun(-1), {}],
  ]);
  await gorevleriYaz("öğretmen görevleri", T, kartOgretmen.uyelik, [
    [
      "Sabah dersinin yoklamasını al",
      "today",
      "high",
      "attendance",
      bugun,
      { due_time: "09:10" },
    ],
    [
      "Son föyün teslimlerini işaretle",
      "focus",
      "normal",
      "homework",
      bugun,
      { estimated_minutes: 30 },
    ],
    [
      "Deneme sonuçlarını sınıfla konuş",
      "planned",
      "normal",
      "exam",
      gun(1),
      {},
    ],
    [
      "Riskli öğrencinin velisiyle görüş",
      "planned",
      "high",
      "parent_meeting",
      gun(2),
      {},
    ],
    ["Yazılı sorularını hazırla", "done", "normal", "exam", gun(-2), {}],
  ]);
  const yoneticiTakvimi = [
    {
      organization_id: org,
      owner_membership_id: yonetici.id,
      title: "Öğretmenler kurulu",
      subtitle: "Toplantı salonu",
      starts_at: saat(bugun, "15:00"),
      ends_at: saat(bugun, "16:00"),
    },
    {
      organization_id: org,
      owner_membership_id: yonetici.id,
      title: "Rehberlik semineri",
      subtitle: "Sınav kaygısıyla başa çıkma",
      starts_at: saat(gun(2), "17:00"),
    },
  ].map(takvim);
  await tablo(
    "yönetici takvimi",
    ADM,
    "POST",
    "calendar_events",
    yoneticiTakvimi
  );
  const ogretmenTakvimi = [
    {
      organization_id: org,
      owner_membership_id: kartOgretmen.uyelik,
      title: "Etüt: soru çözümü",
      subtitle: "Derslik 1",
      starts_at: saat(bugun, "16:00"),
      ends_at: saat(bugun, "17:00"),
    },
    {
      organization_id: org,
      owner_membership_id: kartOgretmen.uyelik,
      title: "Zümre toplantısı",
      starts_at: saat(gun(1), "12:30"),
    },
  ].map(takvim);
  await tablo(
    "öğretmen takvimi",
    T,
    "POST",
    "calendar_events",
    ogretmenTakvimi
  );

  // Ders programı şablonu: ilk sınıfın derslerinden hafta sonu kampı.
  const dersler = siniflar[0].dersler;
  await rpc("ders programı şablonu", ADM, "save_schedule_template", {
    p_organization_id: org,
    p_template_id: null,
    p_name: "Hafta sonu yoğun kamp",
    p_slots: [6, 7].flatMap(g =>
      ["09:00", "10:00", "11:00", "13:00"].map((bas, p) => ({
        day_of_week: g,
        starts_at: bas,
        ends_at: `${bas.slice(0, 2)}:40`,
        subject_id: dersler[(g + p) % dersler.length].dersId,
      }))
    ),
  });

  // Vekil öğretmen: aynı şubeden bir öğretmen bu hafta izinli, yerine başkası.
  const izinli = ogretmenler.find(
    o => o !== kartOgretmen && o.sube === kartOgretmen.sube
  );
  const vekil = ogretmenler.find(
    o => o !== kartOgretmen && o !== izinli && o.sube === izinli?.sube
  );
  if (izinli && vekil)
    await tablo("vekil öğretmen", ADM, "POST", "substitute_assignments", {
      organization_id: org,
      absent_membership_id: izinli.uyelik,
      substitute_membership_id: vekil.uyelik,
      starts_on: gun(-1),
      ends_on: gun(4),
      note: "Sağlık izni",
    });

  // Optik form şablonu: son denemenin bölümleriyle (okuyucunun sütunları).
  const deneme = sonDenemeler[0];
  if (deneme) {
    let sutun = 32;
    await tablo("optik şablon", ADM, "POST", "optical_form_templates", {
      organization_id: org,
      name: "Kurumun optik okuyucusu",
      definition: {
        number: { start: 1, end: 10 },
        name: { start: 11, end: 30 },
        booklet: { start: 31, end: 31 },
        sections: deneme.bolumler.map(b => {
          const bolum = {
            name: b.name,
            start: sutun,
            questionCount: b.question_count,
          };
          sutun += b.question_count;
          return bolum;
        }),
        keyRows: { kind: "firstLines", count: 1 },
      },
    });
  }

  // Takip eşikleri: kurumun kendi sınırları (Raporlar → Takip).
  await tablo(
    "takip eşikleri",
    ADM,
    "POST",
    "tracking_threshold_defaults",
    [
      ["attendance_pct", 80, 90],
      ["homework_pct", 60, 80],
      ["absence_streak", 3, 1],
    ].map(([metric, risk_limit, safe_limit]) => ({
      organization_id: org,
      metric,
      risk_limit,
      safe_limit,
    }))
  );

  // Ödev eki: kart öğretmeninin dersinden son iki ödeve föy (PDF).
  const kendiSiniflari = siniflar.filter(s =>
    s.dersler.some(d => d.ogretmen === kartOgretmen)
  );
  const dersId = kendiSiniflari[0]?.dersler.find(
    d => d.ogretmen === kartOgretmen
  )?.dersId;
  if (dersId) {
    // Biri geçmiş (son ödevi), biri öğretmenin bu gün verdiği yaklaşan ödev:
    // ek "Aktif" listesinde de görünsün.
    const [gecmisOdev] = await tablo(
      "öğretmenin ödevleri",
      T,
      "GET",
      `homework_assignments?class_id=eq.${kendiSiniflari[0].id}&subject_id=eq.${dersId}&archived_at=is.null&select=id,title&order=due_date.desc&limit=1`
    );
    const [yeniOdev] = await tablo(
      "öğretmenin yeni ödevi",
      T,
      "POST",
      "homework_assignments",
      {
        organization_id: org,
        class_id: kendiSiniflari[0].id,
        subject_id: dersId,
        title: "Deneme öncesi tekrar föyü",
        description:
          "Ekteki föyü teslim gününe kadar çözün; takıldığınız soruları işaretleyin.",
        assigned_on: bugun,
        due_date: gun(2),
      }
    );
    for (const odev of [yeniOdev, gecmisOdev].filter(Boolean)) {
      const dosya = ornekPdf([
        "ORBIT - ornek odev foyu",
        "Bu dosya demo icin uretildi.",
        "Sorulari cozup derse getirin.",
      ]);
      const ad = `${odev.title}.pdf`;
      const yol = `${org}/${odev.id}/${randomEk()}-calisma-foyu.pdf`;
      await cagir(
        "ödev eki yükleme",
        `${API_URL}/storage/v1/object/homework-files/${yol}`,
        {
          method: "POST",
          headers: {
            apikey: ANON_KEY,
            Authorization: `Bearer ${T}`,
            "Content-Type": "application/pdf",
          },
          body: dosya,
        }
      );
      await tablo("ödev eki", T, "POST", "homework_attachments", {
        organization_id: org,
        homework_id: odev.id,
        object_path: yol,
        file_name: ad.slice(0, 200),
        mime_type: "application/pdf",
        size_bytes: dosya.length,
      });
    }
  }

  // Öğretmen mesajları: yönetici kart öğretmenine yazar, öğretmen cevaplar.
  const konusma = await rpc("yönetici mesajı", ADM, "start_conversation", {
    target_membership_id: kartOgretmen.uyelik,
  });
  await rpc("yönetici mesajı", ADM, "send_message", {
    target_conversation_id: konusma,
    message_body:
      "Hocam merhaba, cumartesi denemesinde gözetmenlik yapabilir misiniz?",
  });
  await rpc("öğretmen cevabı", T, "send_message", {
    target_conversation_id: konusma,
    message_body: "Olur, 09.00'da okulda olurum.",
  });

  // Yanlış soru defteri: iki kardeş de son denemede yanlış yaptıkları
  // sorulardan bazılarını ve elle ekledikleri birkaçını biriktirmiş. İkisi
  // birden: veli hangi çocuğu seçerse seçsin defter dolu görünsün
  // (2026-12-05, demo denetimi — veli önce kardeşle açılıyordu).
  for (const { ogrenci, no: ogrenciNo } of defterler) {
    if (!ogrenciNo) continue;
    const S = await girisYap("kardeş öğrenci", girisEpostasi(ogrenciNo));
    const kayitlar = [];
    const kendiDenemesi = sonDenemeler.find(d =>
      d.kagitlar.some(k => k.student_id === ogrenci.id)
    );
    if (kendiDenemesi) {
      for (const bolum of kendiDenemesi.bolumler) {
        const kagit = kendiDenemesi.kagitlar.find(
          k => k.student_id === ogrenci.id && k.section_id === bolum.id
        );
        const anahtar = kendiDenemesi.anahtarlar.find(
          a => a.section_id === bolum.id
        ).answers;
        const yanlislar = [...kagit.answers]
          .map((c, i) => [c, i])
          .filter(([c, i]) => c !== " " && c !== anahtar[i])
          .slice(0, 2);
        for (const [verilen, i] of yanlislar)
          kayitlar.push({
            organization_id: org,
            student_id: ogrenci.id,
            subject_id: bolum.subject_id,
            topic: konuOf(
              ogrenci.sinif.dersler.find(d => d.dersId === bolum.subject_id)
                ?.ders ?? bolum.name,
              i
            ),
            note: "Çözümü tekrar et; benzer soruları föyden çöz.",
            status: kayitlar.length % 3 === 2 ? "learned" : "review",
            exam_id: kendiDenemesi.sinav.id,
            section_id: bolum.id,
            question_number: i + 1,
            given_answer: verilen,
            correct_answer: anahtar[i],
          });
        if (kayitlar.length >= 6) break;
      }
    }
    for (const [i, d] of ogrenci.sinif.dersler.slice(0, 3).entries())
      kayitlar.push({
        organization_id: org,
        student_id: ogrenci.id,
        subject_id: d.dersId,
        topic: konuOf(d.ders, i + 1),
        note: "Ödev föyündeki soru; işlem hatası yaptım.",
        status: i === 0 ? "learned" : "review",
        exam_id: null,
        section_id: null,
        question_number: null,
        given_answer: null,
        correct_answer: null,
      });
    await tablo("yanlış soru defteri", S, "POST", "mistake_entries", kayitlar);
  }

  // Sık sorulan sorular (U6): kurumun yazdığı cevaplarla yayında; biri
  // taslak (yönetici "Cevap bekliyor" durumunu da görsün).
  const sss = (category, question, answer, okur, sortOrder) => ({
    organization_id: org,
    category,
    question,
    answer,
    for_students: okur.includes("ö"),
    for_guardians: okur.includes("v"),
    for_teachers: okur.includes("t"),
    is_published: answer !== "",
    sort_order: sortOrder,
  });
  await tablo("sık sorulan sorular", ADM, "POST", "faq_entries", [
    sss(
      "registration",
      "Kayıt yenileme ne zaman yapılır?",
      "Kayıt yenileme her yıl haziranın son haftası başlar. Ön kayıt için sekreterliğe uğramanız ya da bizi aramanız yeterli.",
      "v",
      10
    ),
    sss(
      "payment",
      "Taksit tutarımı ve tarihlerimi nereden görebilirim?",
      "Kayıt ve Ödemeler sekmesinde her taksitin tutarı, vadesi ve ödenip ödenmediği görünür.",
      "v",
      10
    ),
    sss(
      "lessons",
      "Kaçırdığım dersin telafisi nasıl yapılır?",
      "Telafi dersleri cumartesi 10.00'da yapılır. Hangi derse katılacağınızı danışman öğretmeninize bildirin.",
      "öv",
      10
    ),
    sss(
      "lessons",
      "Devamsızlık hakkım ne kadar?",
      "Dönem başına en fazla 10 ders. Devamsızlığınızı Yoklama sekmesinden takip edebilirsiniz.",
      "öv",
      20
    ),
    sss(
      "exams",
      "Deneme sonuçları ne zaman açıklanır?",
      "Denemeden sonraki ilk iş günü, Sınavlar sekmesinde. Yanlışlarınız Yanlış Defteri'ne de düşer.",
      "öv",
      10
    ),
    sss(
      "other",
      "İzin ya da rapor bildirimini nasıl yaparım?",
      "Gün Planı'na not düşün ve müdür yardımcısına haber verin; ders programındaki vekil ataması yöneticiden yapılır.",
      "t",
      10
    ),
    sss("other", "Servis güzergâhları nereden öğrenilir?", "", "öv", 20),
  ]);

  // Maskottan sorular (U6, 2. PR): bir öğrenci kuruma iki soru sorar;
  // yönetici birini cevaplar, öbürü "Gelen sorular"da cevap bekler.
  const soran = defterler.find(d => d.no);
  if (soran) {
    const S = await girisYap("soru soran öğrenci", girisEpostasi(soran.no));
    const cevaplanan = await rpc("öğrenci sorusu", S, "ask_question", {
      question_target: "institution",
      teacher_membership_id: null,
      question_body:
        "Cumartesi telafi dersine kardeşimle birlikte katılabilir miyiz?",
    });
    await rpc("öğrenci sorusu", S, "ask_question", {
      question_target: "institution",
      teacher_membership_id: null,
      question_body: "Kış tatilinde etüt salonu açık olacak mı?",
    });
    await rpc("yönetici cevabı", ADM, "answer_question", {
      target_question_id: cevaplanan,
      answer_body: "Evet, ikiniz de gelebilirsiniz. Saat 10.00'da 2. katta.",
      add_to_faq: false,
    });
  }

  log("özellik örnekleri kuruldu");
}

function randomEk() {
  return Math.random().toString(36).slice(2, 10);
}
