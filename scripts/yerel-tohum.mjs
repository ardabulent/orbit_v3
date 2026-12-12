#!/usr/bin/env node
// Yerel geliştirme tohumu: boş yerel veritabanına örnek bir kurum kurar.
//
// Neden SQL dosyası (supabase/seed.sql) değil: hesaplar GoTrue'nun API'siyle
// açılmak zorunda (`auth.users`'a doğrudan INSERT GoTrue doğrulamasını atlar,
// bkz. supabase/tests/auth/synthetic_email.sh) ve seed.sql CI'daki pgTAP
// koşusuna da girerdi. Bu betik veriyi arayüzün yazdığı yoldan yazar —
// Edge Function, RPC, RLS — yani örnek veri kuralların kendisinden geçer.
//
// Yalnız yerel adreste çalışır; canlı veya uzak bir adres verilirse durur.
//
// Kullanım (depo kökünden, `supabase start` ayaktayken):
//   pnpm yerel:tohum
// Anahtarlar `supabase status -o env` çıktısından okunur. CLI farklı bir
// yoldaysa SUPABASE_CLI ile verilir; ya da API_URL, ANON_KEY ve
// SERVICE_ROLE_KEY doğrudan ortamdan geçilir.
//
// Bütün örnek hesapların şifresi aynıdır (ORBIT_YEREL_SIFRE, yoksa README'deki
// varsayılan). Şifreler ekrana yazılmaz; giriş numaraları yazılır.

import {
  OPERATOR_EPOSTA,
  TohumHatasi,
  bugun,
  edge,
  gun,
  haftaninGunu,
  ilkGiris,
  kurumVarMi,
  operatoruHazirla,
  yerelOrnekOzellik,
  rpc,
  tablo,
} from "./yerel/ortak.mjs";

const KURUM_KISA_AD = "ornek-dershane";

async function tohumla() {
  if (await kurumVarMi(KURUM_KISA_AD)) {
    console.log(
      `[tohum] "${KURUM_KISA_AD}" zaten var; hiçbir şey yazılmadı. Sıfırdan kurmak için: supabase db reset && pnpm yerel:tohum`
    );
    return;
  }

  const hesaplar = [["Platform operatörü", OPERATOR_EPOSTA]];
  const OP = await operatoruHazirla();

  // Kurum: operatör açar, yönetici ilk girişte şifresini değiştirir.
  const kurulum = await edge("kurum kurulumu", OP, "bootstrap-organization", {
    organizationName: "Örnek Dershane",
    organizationSlug: KURUM_KISA_AD,
    branchName: "Merkez",
    adminFullName: "Selin Aydın",
  });
  const org = kurulum.organization_id;
  const yoneticiNo = kurulum.login_number ?? kurulum.admin_login_number;
  const ADM = await ilkGiris(
    "Yönetici",
    yoneticiNo,
    kurulum.temporary_password
  );
  hesaplar.push(["Yönetici — Selin Aydın", yoneticiNo]);

  const [merkez] = await tablo(
    "şube listesi",
    ADM,
    "GET",
    `branches?organization_id=eq.${org}&select=id`
  );
  const [kadikoy] = await tablo("ikinci şube", ADM, "POST", "branches", {
    organization_id: org,
    name: "Kadıköy",
  });

  const dersler = await tablo(
    "dersler",
    ADM,
    "POST",
    "subjects",
    ["Matematik", "Fizik", "Türkçe", "Kimya"].map(name => ({
      organization_id: org,
      name,
    }))
  );
  const [mat, fiz, tur, kim] = dersler.map(d => d.id);
  const [derslik1] = await tablo(
    "derslikler",
    ADM,
    "POST",
    "rooms",
    ["Derslik 1", "Derslik 2"].map(name => ({ organization_id: org, name }))
  );

  // Üyeler: yönetici açar, her biri ilk girişte şifresini değiştirir.
  const uye = async (ad, rol, etiket, subeId = null) => {
    const sonuc = await edge(`üye: ${ad}`, ADM, "create-member", {
      fullName: ad,
      role: rol,
      branchId: subeId,
    });
    const jeton = await ilkGiris(
      ad,
      sonuc.login_number,
      sonuc.temporary_password
    );
    hesaplar.push([`${etiket} — ${ad}`, sonuc.login_number]);
    return { uyelik: sonuc.membership_id, jeton };
  };
  const murat = await uye("Murat Şahin", "teacher", "Öğretmen (Matematik)");
  const elif = await uye(
    "Elif Demir",
    "teacher",
    "Öğretmen (Fizik, Kadıköy)",
    kadikoy.id
  );
  const ogrenciHesap = await uye("Deniz Kaya", "student", "Öğrenci");
  const veliHesap = await uye("Hülya Kaya", "parent", "Veli (Deniz ve Ece)");

  const [sinifA, sinifB] = await tablo("sınıflar", ADM, "POST", "classes", [
    {
      organization_id: org,
      name: "12-A Sayısal",
      branch_id: merkez.id,
      capacity: 20,
    },
    {
      organization_id: org,
      name: "11-B Eşit Ağırlık",
      branch_id: kadikoy.id,
      capacity: 20,
    },
  ]);

  // Öğrenciler ve veliler içe aktarmayla girer (Excel ekranının kullandığı RPC).
  const satir = (ad, no, sinif, veli, telefon) => ({
    full_name: ad,
    student_number: no,
    class_name: sinif,
    guardian_name: veli,
    guardian_phone: telefon,
  });
  const ogrenciler = [
    satir("Deniz Kaya", "1001", "12-A Sayısal", "Hülya Kaya", "05000000001"),
    satir("Ece Kaya", "1002", "12-A Sayısal", "Hülya Kaya", "05000000001"),
    satir("Mert Yıldız", "1003", "12-A Sayısal", "Ahmet Yıldız", "05000000002"),
    satir(
      "Zeynep Arslan",
      "1004",
      "12-A Sayısal",
      "Ayşe Arslan",
      "05000000003"
    ),
    satir("Emre Koç", "1005", "12-A Sayısal", "Fatma Koç", "05000000004"),
    satir(
      "Elif Çelik",
      "1006",
      "11-B Eşit Ağırlık",
      "Ali Çelik",
      "05000000005"
    ),
    satir(
      "Burak Aksoy",
      "1007",
      "11-B Eşit Ağırlık",
      "Sevgi Aksoy",
      "05000000006"
    ),
    satir(
      "Selin Polat",
      "1008",
      "11-B Eşit Ağırlık",
      "Kemal Polat",
      "05000000007"
    ),
  ];
  await rpc("öğrenci içe aktarma", ADM, "import_students", {
    p_organization_id: org,
    p_rows: ogrenciler,
    p_dry_run: false,
  });
  const ogrList = await tablo(
    "öğrenci listesi",
    ADM,
    "GET",
    `students?organization_id=eq.${org}&select=id,student_number`
  );
  const ogr = Object.fromEntries(ogrList.map(o => [o.student_number, o.id]));
  const [hulya] = await tablo(
    "veli arama",
    ADM,
    "GET",
    `guardians?organization_id=eq.${org}&full_name=eq.${encodeURIComponent("Hülya Kaya")}&select=id`
  );

  await rpc("öğrenci hesabı eşleme", ADM, "link_student_account", {
    target_student_id: ogr["1001"],
    target_membership_id: ogrenciHesap.uyelik,
  });
  await rpc("veli hesabı eşleme", ADM, "link_guardian_account", {
    target_guardian_id: hulya.id,
    target_membership_id: veliHesap.uyelik,
  });

  await tablo("sınıf öğretmenleri", ADM, "POST", "class_teachers", [
    {
      organization_id: org,
      class_id: sinifA.id,
      membership_id: murat.uyelik,
      subject_id: mat,
    },
    {
      organization_id: org,
      class_id: sinifB.id,
      membership_id: elif.uyelik,
      subject_id: fiz,
    },
  ]);
  // Branşlar (2026-12-06).
  await rpc("branş Murat", ADM, "set_teacher_subjects", {
    target_membership_id: murat.uyelik,
    target_subject_ids: [mat],
  });
  await rpc("branş Elif", ADM, "set_teacher_subjects", {
    target_membership_id: elif.uyelik,
    target_subject_ids: [fiz],
  });
  await tablo("rehber öğretmen", ADM, "PATCH", `classes?id=eq.${sinifA.id}`, {
    mentor_membership_id: murat.uyelik,
  });

  // Ders programı: bugün bir ders + haftalık şablon.
  await tablo("bugünkü ders", ADM, "POST", "schedule_entries", {
    organization_id: org,
    class_id: sinifA.id,
    subject_id: mat,
    membership_id: murat.uyelik,
    day_of_week: haftaninGunu(bugun),
    starts_at: "09:00",
    ends_at: "09:40",
    room_id: derslik1.id,
  });
  const sablon = await rpc("program şablonu", ADM, "save_schedule_template", {
    p_organization_id: org,
    p_template_id: null,
    p_name: "Hafta içi sabah",
    p_slots: [
      { day_of_week: 1, starts_at: "10:00", ends_at: "10:40", subject_id: mat },
      { day_of_week: 2, starts_at: "10:00", ends_at: "10:40", subject_id: fiz },
      { day_of_week: 3, starts_at: "10:00", ends_at: "10:40", subject_id: tur },
      { day_of_week: 4, starts_at: "10:00", ends_at: "10:40", subject_id: kim },
    ],
  });
  await rpc("şablonu uygulama", ADM, "apply_schedule_template", {
    p_template_id: typeof sablon === "string" ? sablon : sablon?.id,
    p_class_ids: [sinifA.id, sinifB.id],
    p_mode: "fill",
    p_dry_run: false,
  });

  // Yoklama, ödev, sınav: öğretmen kendi sınıfına yazar.
  const T = murat.jeton;
  const [yoklama] = await tablo(
    "yoklama oturumu",
    T,
    "POST",
    "attendance_sessions",
    {
      organization_id: org,
      class_id: sinifA.id,
      subject_id: mat,
      session_date: bugun,
      starts_at: "09:00",
    }
  );
  await rpc("yoklama", T, "record_attendance", {
    target_session_id: yoklama.id,
    entries: [
      { student_id: ogr["1001"], status: "present" },
      { student_id: ogr["1002"], status: "present" },
      { student_id: ogr["1003"], status: "late" },
      { student_id: ogr["1004"], status: "absent" },
      { student_id: ogr["1005"], status: "present" },
    ],
  });

  await tablo("ödev", T, "POST", "homework_assignments", {
    organization_id: org,
    class_id: sinifA.id,
    subject_id: mat,
    title: "Türev alıştırmaları",
    description: "Kitap sayfa 40-45",
    due_date: gun(3),
  });

  const [yazili] = await tablo("yazılı sınav", T, "POST", "exams", {
    organization_id: org,
    class_id: sinifA.id,
    subject_id: mat,
    name: "Matematik 1. Yazılı",
    exam_date: gun(-2),
    max_score: 100,
  });
  await rpc("yazılı notları", T, "record_exam_results", {
    target_exam_id: yazili.id,
    entries: [
      { student_id: ogr["1001"], score: 85 },
      { student_id: ogr["1002"], score: 72 },
      { student_id: ogr["1003"], score: 64 },
      { student_id: ogr["1004"], score: 91 },
      { student_id: ogr["1005"], score: 58 },
    ],
  });

  // Deneme (net): yönetici açar, bölüm bölüm doğru/yanlış girilir.
  const [deneme] = await tablo("deneme sınavı", ADM, "POST", "exams", {
    organization_id: org,
    class_id: sinifA.id,
    name: "TYT Deneme 1",
    exam_date: gun(-7),
    net_penalty: 4,
  });
  const [bolumMat, bolumTur] = await tablo(
    "deneme bölümleri",
    ADM,
    "POST",
    "exam_sections",
    [
      {
        organization_id: org,
        exam_id: deneme.id,
        subject_id: mat,
        name: "Matematik",
        question_count: 40,
        position: 1,
      },
      {
        organization_id: org,
        exam_id: deneme.id,
        subject_id: tur,
        name: "Türkçe",
        question_count: 40,
        position: 2,
      },
    ]
  );
  const netler = [
    ["1001", 28, 8, 33, 5],
    ["1002", 22, 10, 30, 6],
    ["1003", 18, 12, 27, 9],
    ["1004", 34, 4, 35, 3],
    ["1005", 15, 14, 25, 10],
  ];
  await rpc("deneme netleri", ADM, "record_exam_section_results", {
    target_exam_id: deneme.id,
    entries: netler.flatMap(([no, md, my, td, ty]) => [
      { student_id: ogr[no], section_id: bolumMat.id, correct: md, wrong: my },
      { student_id: ogr[no], section_id: bolumTur.id, correct: td, wrong: ty },
    ]),
  });

  // KB2 (2026-12-12): Türkçe bölümünün optik kâğıtları (A kitapçığı,
  // netlerle tutarlı: önce doğrular, sonra yanlışlar, kalan boş) ve tek
  // kitapçık konu dağılımı. Hatalar sona yığıldığı için "Dil Bilgisi" en
  // zayıf konu çıkar.
  const anahtarTur = "ABCDE".repeat(8);
  const yanlisi = harf =>
    "ABCDE"["ABCDE".indexOf(harf) === 4 ? 0 : "ABCDE".indexOf(harf) + 1];
  const kagit = (dogru, yanlis) =>
    Array.from(anahtarTur, (harf, i) =>
      i < dogru ? harf : i < dogru + yanlis ? yanlisi(harf) : " "
    ).join("");
  await rpc("deneme cevap kâğıtları", ADM, "record_exam_answer_sheets", {
    target_exam_id: deneme.id,
    answer_keys: [
      { section_id: bolumTur.id, booklet: "A", answers: anahtarTur },
    ],
    sheets: netler.map(([no, , , td, ty]) => ({
      section_id: bolumTur.id,
      student_id: ogr[no],
      booklet: "A",
      answers: kagit(td, ty),
    })),
  });
  await rpc("deneme konu dağılımı", ADM, "save_exam_topic_map", {
    target_section_id: bolumTur.id,
    target_booklet: "",
    new_ranges: [
      { first: 1, last: 10, topic: "Sözcükte Anlam" },
      { first: 11, last: 20, topic: "Cümlede Anlam" },
      { first: 21, last: 30, topic: "Paragraf" },
      { first: 31, last: 40, topic: "Dil Bilgisi" },
    ],
  });

  // 4.8 R2 (2026-12-12): iki sınıfın birlikte girdiği kurum geneli deneme,
  // TYT Deneme 1'den önce. Öğretmen Murat yalnız 12-A'yı okutur; Raporlar'da
  // kendi sınıflarının ortalamasını (47,8) kurumunkiyle (52,69, 8 sonuç)
  // karşılaştırır. Deniz'in neti (57) son denemesine yakın: gelişim özeti
  // yeni bir cümle yazmaz.
  const [kurumDeneme] = await tablo("kurum denemesi", ADM, "POST", "exams", {
    organization_id: org,
    name: "Kurum Geneli Deneme",
    exam_date: gun(-14),
    net_penalty: 4,
  });
  const [kurumMat, kurumTur] = await tablo(
    "kurum denemesi bölümleri",
    ADM,
    "POST",
    "exam_sections",
    [
      {
        organization_id: org,
        exam_id: kurumDeneme.id,
        subject_id: mat,
        name: "Matematik",
        question_count: 40,
        position: 1,
      },
      {
        organization_id: org,
        exam_id: kurumDeneme.id,
        subject_id: tur,
        name: "Türkçe",
        question_count: 40,
        position: 2,
      },
    ]
  );
  const kurumNetleri = [
    ["1001", 28, 8, 32, 4],
    ["1002", 20, 8, 30, 6],
    ["1003", 16, 12, 26, 8],
    ["1004", 33, 4, 34, 2],
    ["1005", 14, 12, 24, 8],
    ["1006", 30, 4, 35, 2],
    ["1007", 25, 6, 30, 4],
    ["1008", 32, 4, 36, 2],
  ];
  await rpc("kurum denemesi netleri", ADM, "record_exam_section_results", {
    target_exam_id: kurumDeneme.id,
    entries: kurumNetleri.flatMap(([no, md, my, td, ty]) => [
      { student_id: ogr[no], section_id: kurumMat.id, correct: md, wrong: my },
      { student_id: ogr[no], section_id: kurumTur.id, correct: td, wrong: ty },
    ]),
  });

  // Ödeme: Deniz için üç taksit, ilki ödenmiş.
  const plan = await rpc("ödeme planı", ADM, "save_payment_plan", {
    p_organization_id: org,
    p_plan_id: null,
    p_student_id: ogr["1001"],
    p_name: "Yıllık kayıt",
    p_total_amount: 30000,
    p_installments: [
      { due_date: gun(-20), amount: 10000 },
      { due_date: gun(10), amount: 10000 },
      { due_date: gun(40), amount: 10000 },
    ],
  });
  const planId = typeof plan === "string" ? plan : plan?.id;
  const [ilkTaksit] = await tablo(
    "taksitler",
    ADM,
    "GET",
    `installments?plan_id=eq.${planId}&order=sequence_no&limit=1&select=id`
  );
  await tablo(
    "ilk taksit ödendi",
    ADM,
    "PATCH",
    `installments?id=eq.${ilkTaksit.id}`,
    { paid_at: new Date().toISOString() }
  );

  // İletişim: iki duyuru ve veliden öğretmene bir mesaj.
  await tablo("duyurular", ADM, "POST", "daily_feed_posts", [
    {
      organization_id: org,
      title: "Deneme takvimi açıklandı",
      body: "Dönem boyunca her ayın ilk cumartesi TYT denemesi yapılacak.",
      audience: "all",
      kind: "general",
    },
    {
      organization_id: org,
      title: "Veli toplantısı",
      body: "Gelecek hafta cuma 18.00'de veli toplantısı yapılacaktır.",
      audience: "guardians",
      kind: "general",
    },
  ]);
  // Birebir mesajlaşma kalktı (U6, 2026-12-05): veli maskottan kuruma sorar.
  await rpc("veli sorusu", veliHesap.jeton, "ask_question", {
    question_target: "institution",
    teacher_membership_id: null,
    question_body:
      "Merhaba, Deniz bu hafta ödevini teslim edecek; ek süre gerekir mi?",
  });

  // 7.3: verisi silinecek, zaten arşivlenmiş bir öğrenci ve tek çocuklu
  // velisi. Hiçbir sınıfta değil; diğer senaryoların sayılarına girmez.
  const [silinecek] = await tablo(
    "silinecek öğrenci",
    ADM,
    "POST",
    "students",
    {
      organization_id: org,
      full_name: "Silinecek Öğrenci",
      student_number: "1099",
    }
  );
  const [silinecekVeli] = await tablo(
    "silinecek veli",
    ADM,
    "POST",
    "guardians",
    {
      organization_id: org,
      full_name: "Silinecek Veli",
      phone: "05000000099",
    }
  );
  await tablo("silinecek bağ", ADM, "POST", "student_guardians", {
    organization_id: org,
    student_id: silinecek.id,
    guardian_id: silinecekVeli.id,
  });
  await tablo(
    "silinecek arşiv",
    ADM,
    "PATCH",
    `students?id=eq.${silinecek.id}`,
    { archived_at: new Date().toISOString() }
  );

  // C6b: platform panelinde açılıp kapatılacak örnek özellik (yalnız yerel).
  await yerelOrnekOzellik();

  console.log("\n[tohum] Örnek Dershane kuruldu. Giriş bilgileri:\n");
  for (const [rol, giris] of hesaplar)
    console.log(`  ${rol.padEnd(38)} ${giris}`);
  console.log(
    `\n  Şifre hepsinde aynı: ${process.env.ORBIT_YEREL_SIFRE ? "ORBIT_YEREL_SIFRE'de verdiğiniz değer" : "README → Yerel kurulum"}.`
  );
}

try {
  await tohumla();
} catch (error) {
  if (error instanceof TohumHatasi) {
    console.error(`[tohum] Durdu — ${error.message}`);
    console.error(
      "Yarım kalan veriyi temizlemek için: supabase db reset, sonra yeniden pnpm yerel:tohum."
    );
    process.exit(1);
  }
  throw error;
}
