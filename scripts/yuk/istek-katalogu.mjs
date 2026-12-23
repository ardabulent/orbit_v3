// T2 yük testi: uygulamanın gerçekte hangi istekleri attığını kaydeder.
//
// Yük senaryoları tahmine değil bu kayda dayanır. Uygulama gerçek kipte
// açılır. Yük kurumunun her rolünden bir hesapla girilir ve kenar
// çubuğundaki her sekme sırayla açılır. Tarayıcının attığı her API isteği
// sekme sekme yazılır. Canlı bildirim kanallarının adları da yazılır.
//
// İki çıktı:
//   1. Ham kayıt (argüman olarak verilen yol, git dışı): istekler
//      kimlikleriyle birlikte, kaydı alan hesabın kimlik haritası ve canlı
//      kanallar. k6 bunu her sanal kullanıcının kendi kimlikleriyle
//      tekrarlar (`supabase/perf/yuk/yerine.js`). Kimlikler o veritabanına
//      özgü olduğu için kayıt, yükün basılacağı kurulumda alınır.
//   2. `supabase/perf/yuk/katalog.json` (depoya girer): aynı istekler
//      kimliksiz. Yoldaki UUID'ler `:id` olur, gövdeden yalnız alan adları
//      kalır; kişi verisi taşımaz. Hangi sekmenin neye mal olduğunun
//      belgesidir.
//
// Ön koşul: Supabase ayakta ve `ORBIT_TOHUM_PROFIL=yuk` ile tohumlanmış.
// Uygulama gerçek kipte 127.0.0.1:5173'te açık (tarif: ops/yuk/README.md).
//   node scripts/yuk/istek-katalogu.mjs <ham-kayit.json>
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { API_URL, SIFRE } from "../yerel/ortak.mjs";
import { yukHesaplari } from "./hesaplar.mjs";
import { sablonla } from "./saf.mjs";

const UYGULAMA = "http://127.0.0.1:5173";
const KATALOG = "supabase/perf/yuk/katalog.json";
const ROLLER = ["student", "parent", "teacher", "admin"];
const HAM = process.argv[2] || "temp/yuk-kayit.json";

async function rolKaydet(tarayici, hesap) {
  const sayfa = await tarayici.newPage();
  sayfa.on("console", m => {
    if (m.type() === "error")
      console.error(`[tarayıcı] ${m.text().slice(0, 300)}`);
  });
  const sekmeler = [];
  let etkin = { ad: "giriş ve panel", istekler: [] };
  const kanallar = new Set();
  let canliAdres = null;
  const kayitlar = new Map();
  sayfa.on("request", istek => {
    const adres = istek.url();
    if (!adres.startsWith(API_URL) || istek.method() === "OPTIONS") return;
    const kayit = {
      yontem: istek.method(),
      yol: adres.slice(API_URL.length),
      govde: istek.postData() ?? null,
      durum: null,
    };
    kayitlar.set(istek, kayit);
    etkin.istekler.push(kayit);
  });
  // Uygulamanın kendisinin de hata aldığı istekler (ör. boş sonuçta 406)
  // tekrarda hata sayılmasın diye kaydın yanıt durumu da yazılır.
  sayfa.on("requestfinished", async istek => {
    const kayit = kayitlar.get(istek);
    const yanit = kayit && (await istek.response());
    if (yanit) kayit.durum = yanit.status();
  });
  sayfa.on("websocket", soket => {
    const adres = new URL(soket.url());
    canliAdres = `${adres.pathname}?vsn=${adres.searchParams.get("vsn") ?? "1.0.0"}`;
    soket.on("framesent", ({ payload }) => {
      let cerceve;
      try {
        cerceve = JSON.parse(String(payload));
      } catch {
        // Phoenix dışı bir çerçeve: kanal adı taşımaz, atlanır.
        return;
      }
      // Phoenix çerçevesi: v2 dizi [katılma, mesaj, konu, olay, yük],
      // v1 nesne {topic, event, payload}.
      const [konu, olay, yuk] = Array.isArray(cerceve)
        ? [cerceve[2], cerceve[3], cerceve[4]]
        : [cerceve?.topic, cerceve?.event, cerceve?.payload];
      if (olay === "phx_join") kanallar.add(JSON.stringify({ konu, yuk }));
    });
  });

  await sayfa.goto(UYGULAMA);
  await sayfa.getByPlaceholder("10011000").fill(hesap.no);
  await sayfa.locator("#giris-sifre").fill(SIFRE);
  await sayfa.getByRole("button", { name: "Giriş yap" }).click();
  try {
    // Giriş formu kaybolunca giriş olmuştur. "Çıkış Yap" düğmesi beklenmez:
    // ilk açılışta çıkan pencere (tanıtım, duyuru) sayfanın kalanını
    // erişilebilirlik ağacından gizler (T2 sunucu provası, 2026-12-14).
    await sayfa
      .locator("#giris-sifre")
      .waitFor({ state: "detached", timeout: 30_000 });
    await sayfa
      .locator("aside, [role=complementary]")
      .first()
      .waitFor({ state: "attached", timeout: 30_000 });
  } catch (hata) {
    // Giriş olmadıysa sebebini göster: ekrandaki metin ve son istekler.
    console.error(`[katalog] ${hesap.rol} girişi olmadı; adres ${sayfa.url()}`);
    console.error((await sayfa.locator("body").innerText()).slice(0, 1500));
    console.error(
      JSON.stringify(etkin.istekler.slice(-8), null, 1).slice(0, 3000)
    );
    throw hata;
  }
  await sayfa.waitForTimeout(4000);
  for (let i = 0; i < 3; i++) {
    await sayfa.keyboard.press("Escape");
    await sayfa.waitForTimeout(300);
  }
  sekmeler.push(etkin);

  // Yalnız gezinme sekmeleri (kenar çubuğundaki <nav>); profil ve daraltma
  // düğmeleri dışarıda kalır. Bir sekme tıklanamazsa kayıt sürer, not düşülür.
  const menu = sayfa.locator("aside nav button");
  const adlar = (await menu.allInnerTexts()).map(
    ad => ad.trim().split("\n")[0]
  );
  for (const [sira, ad] of adlar.entries()) {
    if (!ad) continue;
    etkin = { ad, istekler: [] };
    sekmeler.push(etkin);
    try {
      await menu.nth(sira).click({ timeout: 10_000 });
    } catch (hata) {
      etkin.tiklanamadi = String(hata).slice(0, 200);
      console.error(`[katalog] ${hesap.rol}: "${ad}" tıklanamadı`);
    }
    await sayfa.waitForTimeout(3000);
    await sayfa.keyboard.press("Escape");
  }
  await sayfa.close();
  return {
    rol: hesap.rol,
    kimlik: hesap.kimlik,
    canliAdres,
    sekmeler,
    canliKanallar: [...kanallar].map(k => JSON.parse(k)),
  };
}

const hesaplar = await yukHesaplari();
const tarayici = await chromium.launch();
const roller = [];
try {
  for (const rol of ROLLER) {
    const hesap = hesaplar.find(h => h.rol === rol);
    if (!hesap) throw new Error(`yük kurumunda ${rol} hesabı yok`);
    console.log(`[katalog] ${rol} kaydediliyor`);
    roller.push(await rolKaydet(tarayici, hesap));
  }
} finally {
  await tarayici.close();
}

writeFileSync(HAM, JSON.stringify({ roller }));
const katalog = {
  aciklama:
    "Uygulamanın rol ve sekme başına attığı API istekleri (T2). Üreten: scripts/yuk/istek-katalogu.mjs. Kimlik ve değer içermez.",
  roller: roller.map(r => ({
    rol: r.rol,
    canliKanallar: r.canliKanallar.map(k =>
      String(k.konu).replace(/[0-9a-f-]{36}/gi, ":id")
    ),
    sekmeler: r.sekmeler.map(s => ({
      ad: s.ad,
      istekler: s.istekler.map(i =>
        sablonla(i.yontem, `${API_URL}${i.yol}`, i.govde)
      ),
    })),
  })),
};
writeFileSync(KATALOG, JSON.stringify(katalog, null, 2) + "\n");
const toplam = roller.reduce(
  (n, r) => n + r.sekmeler.reduce((m, s) => m + s.istekler.length, 0),
  0
);
console.log(`[katalog] ${toplam} istek → ${HAM} ve ${KATALOG}`);
