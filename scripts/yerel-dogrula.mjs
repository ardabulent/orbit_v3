#!/usr/bin/env node
// Çok kurumlu örnek verinin doğrulaması (ana plan 5.6).
//
// `pnpm yerel:tohum:coklu`'dan sonra koşar. Her kurumda dört rolle giriş
// yapar ve her rolün yalnız görmesi gerekeni gördüğünü, kurumların birbirini
// görmediğini ve verinin ekranların beklediği biçimde olduğunu sınar.
// Örnek hesaplar servis anahtarıyla seçilir; kontroller o hesabın kendi
// oturumuyla, yani RLS'ten geçerek yapılır.
//
// Yalnız yerelde çalışır. Kullanım: pnpm yerel:dogrula

import {
  API_URL,
  TohumHatasi,
  cagir,
  girisYap,
  kullanicilar,
  rpc,
  servis,
  tablo,
} from "./yerel/ortak.mjs";

const KURUMLAR = ["atlas-yks", "zirve-akademi", "pusula-lgs", "kampus-egitim"];

const sonuclar = [];
function kontrol(kurum, ad, gecti, ayrinti = "") {
  sonuclar.push({ kurum, ad, gecti, ayrinti });
  console.log(`  ${gecti ? "✓" : "✗"} ${ad}${ayrinti ? ` — ${ayrinti}` : ""}`);
}

const yonet = yol =>
  cagir("servis okuması", `${API_URL}/rest/v1/${yol}`, { headers: servis() });

/** Satır sayısı, oturum sahibinin gördüğü kadar. */
async function say(jeton, yol) {
  return (await tablo(`say ${yol}`, jeton, "GET", yol)).length;
}

let epostalar;

async function ornekHesaplar(kisaAd) {
  epostalar ??= new Map([...(await kullanicilar())].map(([e, id]) => [id, e]));
  const [org] = await yonet(`organizations?slug=eq.${kisaAd}&select=id,name`);
  if (!org) return null;
  const uyelikler = await yonet(
    `organization_memberships?organization_id=eq.${org.id}&status=eq.active&select=id,role,person_code,user_id`
  );
  // Oturum e-postası (giriş numarası@orbit.invalid).
  const no = uyelik => epostalar.get(uyelik?.user_id);
  const yonetici = uyelikler.find(u => u.role === "admin");
  const [sinif] = await yonet(
    `classes?organization_id=eq.${org.id}&select=id,mentor_membership_id&order=created_at&limit=1`
  );
  const ogretmen = uyelikler.find(u => u.id === sinif.mentor_membership_id);
  // Tohumun kuruma soru sorduran iki çocuklu veli: 1001 numaralı öğrencinin
  // velisi (ilk kardeş çifti).
  const [ilkOgrenci] = await yonet(
    `students?organization_id=eq.${org.id}&student_number=eq.1001&select=student_guardians(guardian_id)`
  );
  const veliler = await yonet(
    `guardians?id=eq.${ilkOgrenci.student_guardians[0].guardian_id}&select=id,auth_user_id,student_guardians(student_id)`
  );
  const ikiCocuklu = veliler[0];
  const veli = uyelikler.find(
    u => u.role === "parent" && u.user_id === ikiCocuklu?.auth_user_id
  );
  const [cocuk] = await yonet(
    `students?id=in.(${ikiCocuklu.student_guardians.map(b => b.student_id).join(",")})&auth_user_id=not.is.null&select=id,auth_user_id&limit=1`
  );
  const ogrenci = uyelikler.find(
    u => u.role === "student" && u.user_id === cocuk?.auth_user_id
  );
  return {
    org,
    yonetici: no(yonetici),
    ogretmen: no(ogretmen),
    veli: no(veli),
    ogrenci: no(ogrenci),
    ogrenciId: cocuk?.id,
    cocukIdleri: ikiCocuklu.student_guardians.map(b => b.student_id),
  };
}

async function dogrula() {
  const hesaplar = {};
  for (const kisaAd of KURUMLAR) {
    hesaplar[kisaAd] = await ornekHesaplar(kisaAd);
    if (!hesaplar[kisaAd]) {
      console.error(
        `[doğrula] "${kisaAd}" yok. Önce: supabase db reset && pnpm yerel:tohum:coklu`
      );
      process.exit(1);
    }
  }

  for (const [sira, kisaAd] of KURUMLAR.entries()) {
    const h = hesaplar[kisaAd];
    const baskaOrg = hesaplar[KURUMLAR[(sira + 1) % KURUMLAR.length]].org;
    const k = (ad, gecti, ayrinti) => kontrol(h.org.name, ad, gecti, ayrinti);
    console.log(`\n${h.org.name}`);

    // --- Yönetici ---
    const ADM = await girisYap("yönetici", h.yonetici);
    k(
      "Yönetici yalnız kendi kurumunu görür",
      (await say(ADM, "organizations?select=id")) === 1
    );
    const ogrenciSayisi = await say(ADM, "students?select=id");
    k("Yönetici 30 öğrenci görür", ogrenciSayisi === 30, `${ogrenciSayisi}`);
    k("Yönetici 30 veli görür", (await say(ADM, "guardians?select=id")) === 30);
    k(
      "Yönetici başka kurumun öğrencisini görmez",
      (await say(
        ADM,
        `students?organization_id=eq.${baskaOrg.id}&select=id`
      )) === 0
    );
    let yazamadi = false;
    try {
      await tablo("başka kuruma sınıf", ADM, "POST", "classes", {
        organization_id: baskaOrg.id,
        name: "Sızma denemesi",
      });
    } catch (error) {
      yazamadi = error instanceof TohumHatasi;
    }
    k("Yönetici başka kuruma yazamaz", yazamadi);

    const takip = await rpc("takip", ADM, "tracking_student_metrics", {
      p_weeks: 8,
      p_class_id: null,
      p_student_id: null,
    });
    const devam = takip
      .filter(s => s.lesson_count > 0)
      .map(
        s =>
          (Number(s.present_count) + Number(s.late_count)) /
          Number(s.lesson_count)
      );
    const dusuk = devam.filter(d => d < 0.8).length;
    const yuksek = devam.filter(d => d >= 0.9).length;
    k("Takip 30 öğrenci döndürür", takip.length === 30, `${takip.length}`);
    k(
      "Devam dağılımı anlamlı (riskli ve güvenli öğrenci var)",
      dusuk >= 2 && yuksek >= 8,
      `devam <%80: ${dusuk}, ≥%90: ${yuksek}`
    );
    const netli = takip.filter(s => s.last_net !== null).length;
    k(
      "Denemeye girenlerin neti var",
      netli >= 20,
      `${netli} öğrencide son net`
    );
    const odevli = takip.filter(s => Number(s.homework_expected) > 0).length;
    k("Ödev teslim oranı hesaplanır", odevli === 30, `${odevli}`);
    const seri = takip.filter(s => Number(s.absence_streak) >= 3).length;
    k("Üst üste devamsızlık serisi olan öğrenci var", seri >= 1, `${seri}`);

    const denemeler = await say(ADM, "exams?net_penalty=not.is.null&select=id");
    const yazililar = await say(ADM, "exams?net_penalty=is.null&select=id");
    k(
      "Denemeler ve yazılılar var",
      denemeler >= 7 && yazililar >= 4,
      `${denemeler} deneme, ${yazililar} yazılı`
    );
    const gecikmis = await say(
      ADM,
      `installments?paid_at=is.null&due_date=lt.${new Date().toISOString().slice(0, 10)}&select=id`
    );
    k(
      "Gecikmiş taksit var (ödeme ekranı boş değil)",
      gecikmis > 0,
      `${gecikmis}`
    );

    // --- Öğretmen ---
    const T = await girisYap("öğretmen", h.ogretmen);
    const ogretmenGorur = await say(T, "students?select=id");
    k(
      "Öğretmen yalnız okuttuğu öğrencileri görür",
      ogretmenGorur > 0 && ogretmenGorur <= 30,
      `${ogretmenGorur}`
    );
    k(
      "Öğretmen başka kurumun öğrencisini görmez",
      (await say(T, `students?organization_id=eq.${baskaOrg.id}&select=id`)) ===
        0
    );
    k(
      "Öğretmen ödeme planlarını görmez",
      (await say(T, "payment_plans?select=id")) === 0
    );
    const notlu = await yonet(
      `student_followup_notes?organization_id=eq.${h.org.id}&select=student_id&limit=1`
    );
    const notlar = await rpc("not listesi", T, "student_followup_notes_list", {
      p_student_id: notlu[0]?.student_id,
    });
    k("Öğretmen takip notlarını görür", notlar.length >= 1, `${notlar.length}`);

    // --- Öğrenci ---
    const O = await girisYap("öğrenci", h.ogrenci);
    k(
      "Öğrenci yalnız kendini görür",
      (await say(O, "students?select=id")) === 1
    );
    k(
      "Öğrenci takip notlarını görmez",
      (await say(O, "student_followup_notes?select=id")) === 0
    );
    const sonuclari = await tablo(
      "öğrenci netleri",
      O,
      "GET",
      "exam_section_results?select=student_id"
    );
    k(
      "Öğrenci yalnız kendi netlerini görür",
      sonuclari.length > 0 &&
        sonuclari.every(r => r.student_id === h.ogrenciId),
      `${sonuclari.length} satır`
    );

    // --- Veli ---
    const V = await girisYap("veli", h.veli);
    const cocuklar = await tablo(
      "veli çocukları",
      V,
      "GET",
      "students?select=id"
    );
    k(
      "Veli iki çocuğunu görür, başkasını görmez",
      cocuklar.length === 2 && cocuklar.every(c => h.cocukIdleri.includes(c.id))
    );
    const bildirim = await say(V, "notifications?select=id");
    k("Veliye bildirim düşmüş", bildirim > 0, `${bildirim}`);
    const takvim = await say(
      V,
      "daily_feed_posts?event_date=not.is.null&select=id"
    );
    k("Veli tarihli duyuruları görür (takvim)", takvim >= 2, `${takvim}`);
    // Birebir mesajlaşma kalktı (U6, 2026-12-05); veli kuruma soru sormuş.
    const soru = (await rpc("sorularım", V, "my_questions", {})).length;
    k("Velinin kuruma sorusu var", soru >= 1, `${soru}`);
  }

  const kalan = sonuclar.filter(s => !s.gecti);
  console.log(
    `\n[doğrula] ${sonuclar.length} kontrol, ${sonuclar.length - kalan.length} geçti, ${kalan.length} kaldı.`
  );
  if (kalan.length) {
    for (const s of kalan)
      console.log(
        `  ✗ ${s.kurum}: ${s.ad}${s.ayrinti ? ` — ${s.ayrinti}` : ""}`
      );
    process.exit(1);
  }
}

try {
  await dogrula();
} catch (error) {
  if (error instanceof TohumHatasi) {
    console.error(`[doğrula] Durdu — ${error.message}`);
    process.exit(1);
  }
  throw error;
}
