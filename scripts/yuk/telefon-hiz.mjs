#!/usr/bin/env node
/**
 * Telefon hız ve ekran ölçümü (T3 son test, 2026-12-19).
 *
 * Uygulamayı yavaş bir telefon gibi açar: 390×844 ekran, dokunmatik, "yavaş
 * 4G" ağ (150 ms gidiş-dönüş, 1,6 Mbit/sn iniş, 750 kbit/sn çıkış; Lighthouse'un
 * telefon ayarı) ve 4 kat yavaşlatılmış işlemci. Her rol için:
 *   1. Giriş ekranının ilk açılışı (önbelleksiz): ekranın görünme süresi ve
 *      indirilen bayt.
 *   2. Giriş: düğmeye basıştan panelin oturmasına (ağ 1 sn susana) kadar süre
 *      ve API istek sayısı.
 *   3. Menüdeki her sekme: dokunuştan ağın susmasına kadar süre, istek sayısı,
 *      yatay taşma (360 ve 390 px) ve konsol hataları.
 *
 * YALNIZ yerel yığına karşı (tohum hesapları, `pnpm yerel:tohum`): adres yerel
 * değilse durur. Uygulama derlenmiş hâliyle sunulmalı (`vite build` +
 * `vite preview`); geliştirme sunucusu paketlenmemiş dosya yollar ve telefonu
 * temsil etmez.
 *
 * Kullanım: node scripts/yuk/telefon-hiz.mjs <uygulama adresi> <çıktı.json> [rol,rol]
 *   ORBIT_YEREL_SIFRE tohum şifresi (yoksa README'deki varsayılan).
 */
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const ADRES = process.argv[2] || "http://127.0.0.1:4173";
const CIKTI = process.argv[3] || "telefon-hiz.json";
const ROLLER = (process.argv[4] || "ogrenci,veli,ogretmen,yonetici").split(",");
const SIFRE = process.env.ORBIT_YEREL_SIFRE || "Yerel-Orbit-2026";
const HESAP = {
  yonetici: "10001000",
  ogretmen: "10001001",
  ogrenci: "10001003",
  veli: "10001004",
};

const yerel = a => {
  const { protocol, hostname } = new URL(a);
  return protocol === "http:" && ["127.0.0.1", "localhost"].includes(hostname);
};
if (!yerel(ADRES)) throw new Error(`Yalnız yerel adres: ${ADRES}`);

const YAVAS_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};

/** Sayfanın ağ trafiğini izler: API istekleri, bayt, sessizlik. */
function ağİzle(page) {
  const durum = { acik: new Set(), api: 0, bayt: 0, sonHareket: Date.now() };
  page.on("request", istek => {
    durum.acik.add(istek);
    durum.sonHareket = Date.now();
    const url = istek.url();
    if (
      /\/(rest|auth|functions)\/v1\//.test(url) &&
      istek.method() !== "OPTIONS"
    )
      durum.api += 1;
    if (!yerel(url) && !url.startsWith("data:") && !url.startsWith("blob:"))
      throw new Error(`Yerel olmayan istek: ${url}`);
  });
  const bitti = istek => {
    durum.acik.delete(istek);
    durum.sonHareket = Date.now();
  };
  page.on("requestfinished", async istek => {
    bitti(istek);
    try {
      const boy = await istek.sizes();
      durum.bayt += boy.responseBodySize + boy.responseHeadersSize;
    } catch {
      // Ölçüm dışı: boyutu okunamayan istek sayılmaz, süre etkilenmez.
    }
  });
  page.on("requestfailed", bitti);
  return durum;
}

/** Ağ `sessiz` ms boyunca boşta kalana kadar bekler; sessizliğin başını döndürür. */
async function ağSusunca(durum, sessiz = 1000, tavan = 60_000) {
  const bas = Date.now();
  for (;;) {
    await new Promise(r => setTimeout(r, 100));
    if (durum.acik.size === 0 && Date.now() - durum.sonHareket >= sessiz)
      return durum.sonHareket;
    if (Date.now() - bas > tavan) return Date.now();
  }
}

async function telefonBaglami(browser, genislik = 390) {
  const baglam = await browser.newContext({
    viewport: { width: genislik, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    userAgent:
      "Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
  });
  const page = await baglam.newPage();
  const cdp = await baglam.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", YAVAS_4G);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return { baglam, page };
}

async function tasmaVar(page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
}

async function gelismeleriKapat(page) {
  // "Gelişmeler" penceresi girişte açılır ve menüyü örter. "Kapat" ile
  // kapatılır ("Gördüm" okundu işaretler; ölçüm veriyi değiştirmesin).
  const pencere = page.getByRole("dialog");
  if (await pencere.isVisible().catch(() => false)) {
    await pencere.getByRole("button", { name: "Kapat", exact: true }).click();
    await pencere.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  }
}

async function menuSekmeleri(page) {
  await gelismeleriKapat(page);
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  const menu = page.getByRole("complementary");
  await menu.waitFor();
  const adlar = await menu
    .getByRole("button")
    .evaluateAll(dugmeler =>
      dugmeler
        .map(d => d.getAttribute("aria-label") || d.textContent?.trim() || "")
        .filter(Boolean)
    );
  await menuyuKapat(page);
  return adlar.filter(
    ad => !/Menüyü|Çıkış|daralt|genişlet|kapat|Profili/i.test(ad)
  );
}

/** Çekmece açıksa kapatır (Escape çekmeceyi kapatmaz; perde düğmesi kapatır). */
async function menuyuKapat(page) {
  // Çekmecenin içindeki "Menüyü kapat" kapalıyken de DOM'da (ekran dışında)
  // durur; açık olduğunun işareti arkadaki perdedir (ikinci düğme).
  const dugmeler = page.getByRole("button", { name: "Menüyü kapat" });
  if ((await dugmeler.count()) > 1) {
    await dugmeler.first().click();
    await page
      .waitForFunction(
        () =>
          document.querySelectorAll('button[aria-label="Menüyü kapat"]')
            .length < 2,
        null,
        { timeout: 5000 }
      )
      .catch(() => {});
  }
}

async function sekmeAc(page, ad) {
  await gelismeleriKapat(page);
  await menuyuKapat(page);
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  await page
    .getByRole("complementary")
    .getByRole("button", { name: ad, exact: true })
    .first()
    .click();
  // Sekme seçilince çekmece kendiliğinden kapanmalı; kapanmadıysa kapatılır.
  await menuyuKapat(page);
}

async function rolOlc(browser, rol) {
  const { baglam, page } = await telefonBaglami(browser);
  const hatalar = [];
  page.on("console", m => {
    if (m.type() === "error") hatalar.push(m.text().slice(0, 200));
  });
  page.on("pageerror", e => hatalar.push(String(e).slice(0, 200)));
  const ag = ağİzle(page);

  // 1 · İlk açılış (önbelleksiz)
  let t0 = Date.now();
  await page.goto(ADRES, { waitUntil: "commit" });
  await page.getByPlaceholder("10011000").waitFor({ timeout: 60_000 });
  const girisEkrani = Date.now() - t0;
  await ağSusunca(ag);
  const ilkBayt = ag.bayt;

  // 2 · Giriş
  await page.getByPlaceholder("10011000").fill(HESAP[rol]);
  await page.locator("#giris-sifre").fill(SIFRE);
  const apiOnce = ag.api;
  t0 = Date.now();
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page
    .getByRole("button", { name: "Menüyü aç" })
    .or(page.getByRole("dialog", { name: "Gelişmeler" }))
    .first()
    .waitFor({ timeout: 60_000 });
  const panelGorundu = Date.now() - t0;
  const susma = await ağSusunca(ag);
  const giris = {
    panelGorundu,
    panelOturdu: susma - t0,
    istek: ag.api - apiOnce,
  };

  // 3 · Sekmeler
  const sekmeler = [];
  for (const ad of await menuSekmeleri(page)) {
    const once = ag.api;
    t0 = Date.now();
    try {
      await sekmeAc(page, ad);
      const son = await ağSusunca(ag, 800);
      sekmeler.push({
        ad,
        sure: Math.max(son - t0, 0),
        istek: ag.api - once,
        tasma390: await tasmaVar(page),
      });
    } catch (hata) {
      sekmeler.push({ ad, hata: String(hata).slice(0, 160) });
    }
  }
  await baglam.close();

  // 360 px: yalnız yatay taşma (ağ/işlemci yavaşlatılmadan da aynı)
  const dar = await browser.newContext({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
    locale: "tr-TR",
  });
  const p2 = await dar.newPage();
  await p2.goto(ADRES);
  await p2.getByPlaceholder("10011000").fill(HESAP[rol]);
  await p2.locator("#giris-sifre").fill(SIFRE);
  await p2.getByRole("button", { name: "Giriş yap" }).click();
  await p2
    .getByRole("button", { name: "Menüyü aç" })
    .or(p2.getByRole("dialog", { name: "Gelişmeler" }))
    .first()
    .waitFor({ timeout: 30_000 });
  const tasma360 = [];
  if (await tasmaVar(p2)) tasma360.push("panel");
  for (const s of sekmeler.filter(s => !s.hata)) {
    try {
      await sekmeAc(p2, s.ad);
      await p2.waitForLoadState("networkidle", { timeout: 15_000 });
      if (await tasmaVar(p2)) tasma360.push(s.ad);
    } catch {
      tasma360.push(`${s.ad} (açılamadı)`);
    }
  }
  await dar.close();

  return { rol, girisEkrani, ilkBayt, giris, sekmeler, tasma360, hatalar };
}

const browser = await chromium.launch();
const sonuc = [];
try {
  for (const rol of ROLLER) {
    const r = await rolOlc(browser, rol);
    sonuc.push(r);
    console.log(
      `${rol}: giriş ekranı ${r.girisEkrani} ms (${Math.round(r.ilkBayt / 1024)} KB), ` +
        `panel ${r.giris.panelGorundu} ms, oturdu ${r.giris.panelOturdu} ms, ${r.giris.istek} istek`
    );
    for (const s of r.sekmeler)
      console.log(
        s.hata
          ? `  ${s.ad}: HATA ${s.hata}`
          : `  ${s.ad}: ${s.sure} ms, ${s.istek} istek${s.tasma390 ? ", 390'da TAŞMA" : ""}`
      );
    if (r.tasma360.length)
      console.log(`  360'ta taşma: ${r.tasma360.join(", ")}`);
    if (r.hatalar.length) console.log(`  konsol hataları: ${r.hatalar.length}`);
  }
} finally {
  await browser.close();
  writeFileSync(
    CIKTI,
    JSON.stringify(
      { adres: ADRES, tarih: new Date().toISOString(), sonuc },
      null,
      2
    )
  );
}
