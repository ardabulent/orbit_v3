#!/usr/bin/env node
// Tanıtım sayfasının gerçek uygulama ekranlarını çeker (2026-12-07, kurum
// sahibi onayı: "sitede uygulama içi ekranların birebir aynısı").
//
// Ne yapar: yerelde gerçek kipte çalışan uygulamayı (örnek veri, 4 kurum —
// `pnpm yerel:tohum:coklu`) başsız Chrome'la açar, dört demo kart hesabıyla
// sihirli bağlantı üzerinden oturum açar, sekmeleri gezer ve `tanitim/ekranlar/`
// altına WebP yazar. Yeni bağımlılık yok: Chrome makinede, CDP'yi Node'un
// kendi WebSocket'i konuşur.
//
// Yalnız YEREL çalışır: uygulama ve Supabase adresi 127.0.0.1/localhost
// değilse durur (servis anahtarı canlıya asla gitmesin; kapalı tarafta kal).
// Örnek veri sahtedir; ekranlarda gerçek kişi yoktur.
//
// Çalıştırma (depo kökünden):
//   SUPABASE_SERVICE_ROLE_KEY=<supabase status -o env> node scripts/tanitim-ekranlari.mjs
// İsteğe bağlı: TEMA=dark, ORBIT_UYGULAMA (varsayılan http://127.0.0.1:5173),
// SUPABASE_URL (varsayılan http://127.0.0.1:55321), CHROME_PATH, YALNIZ=ad1,ad2.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const UYGULAMA = process.env.ORBIT_UYGULAMA ?? "http://127.0.0.1:5173";
const SUPABASE = process.env.SUPABASE_URL ?? "http://127.0.0.1:55321";
const SERVIS = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CHROME =
  process.env.CHROME_PATH ??
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const CIKTI = path.resolve("tanitim/ekranlar");
const YALNIZ = process.env.YALNIZ ? process.env.YALNIZ.split(",") : null;
// Tanıtım sayfası açık renkli (2026-12-07); ekranlar da açık temada.
const TEMA = process.env.TEMA === "dark" ? "dark" : "light";

function yerelMi(adres) {
  const host = new URL(adres).hostname;
  return host === "127.0.0.1" || host === "localhost" || host === "[::1]";
}
if (!yerelMi(UYGULAMA) || !yerelMi(SUPABASE)) {
  console.error("Durdu: bu betik yalnız yerel adreslerle çalışır.");
  process.exit(1);
}
if (!SERVIS) {
  console.error(
    "Durdu: SUPABASE_SERVICE_ROLE_KEY yok (yerel `supabase status -o env`)."
  );
  process.exit(1);
}

const MASAUSTU = { width: 1440, height: 900, mobile: false };
const TELEFON = { width: 390, height: 844, mobile: true };

// Hesaplar: client/src/auth/demoSiteAccounts.ts ile aynı (demo sitesiyle
// birebir aynı ad ve rakamlar çıksın).
const CEKIMLER = [
  {
    hesap: "10001000",
    ekran: MASAUSTU,
    cekimler: [
      { ad: "yonetici-genel", sekme: "Genel Bakış" },
      { ad: "yonetici-sinavlar", sekme: "Sınavlar", sonra: "TYT Deneme 6" },
      { ad: "yonetici-odemeler", sekme: "Kayıt ve Ödemeler" },
      { ad: "yonetici-raporlar", sekme: "Raporlar" },
      // Yapay zekâ kartları (GH4): kurum ve öğrenci profil analizi.
      // 2026-12-23'ten beri Yapay Zekâ sekmesinde; öğrenci analizine
      // Takip'teki bağlantıyla gidilir (öğrenci seçili açılır).
      {
        ad: "yz-kurum",
        sekme: "Yapay Zekâ",
        odak: "Kurum profil analizi",
        kirp: 1,
      },
      {
        ad: "yz-ogrenci",
        sekme: "Raporlar",
        sonra: ["Takip", "Esra Karaca", "Bu öğrencinin yapay zekâ analizi"],
        odak: "Öğrenci profil analizi",
        kirp: 1,
      },
      { ad: "yonetici-program", sekme: "Ders Programı" },
      // Formlar (U5): bursluluk, ön kayıt, anket; anketin puan özeti.
      {
        ad: "form-liste",
        sekme: "Kayıt ve Ödemeler",
        sonra: ["Formlar"],
      },
      {
        ad: "form-anket",
        sekme: "Kayıt ve Ödemeler",
        sonra: ["Formlar", "Yanıtlar (14)"],
        pencere: true,
      },
      { ad: "yonetici-iletisim", sekme: "İletişim" },
    ],
  },
  {
    hesap: "10001001",
    ekran: MASAUSTU,
    cekimler: [
      { ad: "ogretmen-gun", sekme: "Gün Planı" },
      { ad: "ogretmen-odevler", sekme: "Ödevler" },
    ],
  },
  // Pazartesi dersi olan öğretmen (yoklama boş çıkmasın).
  {
    hesap: "10001006",
    ekran: MASAUSTU,
    cekimler: [
      { ad: "ogretmen-yoklama", sekme: "Yoklama", sonra: "Yoklama al" },
    ],
  },
  {
    hesap: "10001011",
    ekran: MASAUSTU,
    cekimler: [
      { ad: "ogrenci-genel", sekme: "Genel Bakış" },
      { ad: "ogrenci-yanlis", sekme: "Yanlış Defteri" },
      // SSS robotu (U6): maskot paneli açık.
      {
        ad: "sss-ogrenci",
        sekme: "Genel Bakış",
        sonra: ["@button[aria-label^='Yardım']", "@details summary"],
        pencere: true,
      },
      {
        ad: "yz-benzer",
        sekme: "Yanlış Defteri",
        odak: "Benzer soru",
        kirp: 2,
      },
    ],
  },
  {
    hesap: "10001021",
    ekran: MASAUSTU,
    cekimler: [{ ad: "veli-genel", sekme: "Genel Bakış" }],
  },
  {
    hesap: "10001011",
    ekran: TELEFON,
    cekimler: [{ ad: "telefon-ogrenci", sekme: "Özet" }],
  },
  {
    hesap: "10001021",
    ekran: TELEFON,
    cekimler: [
      { ad: "telefon-veli", sekme: "Özet" },
      {
        ad: "telefon-sss",
        sekme: "Özet",
        sonra: ["@button[aria-label^='Yardım']"],
        pencere: true,
      },
    ],
  },
  {
    hesap: "10001006",
    ekran: TELEFON,
    cekimler: [
      { ad: "telefon-ogretmen", sekme: "Yoklama", sonra: "Yoklama al" },
    ],
  },
];

const bekle = ms => new Promise(r => setTimeout(r, ms));

async function sihirliBaglanti(hesap) {
  const yanit = await fetch(`${SUPABASE}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: {
      apikey: SERVIS,
      Authorization: `Bearer ${SERVIS}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "magiclink",
      email: `${hesap}@orbit.invalid`,
      redirect_to: UYGULAMA,
    }),
  });
  if (!yanit.ok)
    throw new Error(`Bağlantı üretilemedi (${hesap}): HTTP ${yanit.status}`);
  const govde = await yanit.json();
  const baglanti = govde.action_link ?? govde.properties?.action_link;
  if (!baglanti)
    throw new Error(`Bağlantı yanıtında action_link yok (${hesap}).`);
  return baglanti;
}

function cdpBaglan(wsAdresi) {
  const ws = new WebSocket(wsAdresi);
  let sayac = 0;
  const bekleyen = new Map();
  ws.addEventListener("message", olay => {
    const ileti = JSON.parse(olay.data);
    if (ileti.id && bekleyen.has(ileti.id)) {
      const { coz, reddet } = bekleyen.get(ileti.id);
      bekleyen.delete(ileti.id);
      if (ileti.error) reddet(new Error(ileti.error.message));
      else coz(ileti.result);
    }
  });
  const gonder = (method, params = {}, sessionId) =>
    new Promise((coz, reddet) => {
      const id = ++sayac;
      bekleyen.set(id, { coz, reddet });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return new Promise((coz, reddet) => {
    ws.addEventListener("open", () => coz({ gonder, kapat: () => ws.close() }));
    ws.addEventListener("error", () =>
      reddet(new Error("CDP bağlantısı açılamadı."))
    );
  });
}

async function degerlendir(cdp, oturum, ifade) {
  const sonuc = await cdp.gonder(
    "Runtime.evaluate",
    { expression: ifade, awaitPromise: true, returnByValue: true },
    oturum
  );
  if (sonuc.exceptionDetails) throw new Error(sonuc.exceptionDetails.text);
  return sonuc.result.value;
}

// Görünür ve metni tam eşleşen ilk düğmeye/bağlantıya tıklar.
// "@" ile başlarsa CSS seçicisi (ör. aria-label ile düğme).
const tikla = metin => `(() => {
  const m = ${JSON.stringify(metin)};
  if (m.startsWith("@")) {
    const e = document.querySelector(m.slice(1));
    if (!e) return false;
    e.click();
    return true;
  }
  const adaylar = [...document.querySelectorAll('button, a, [role="tab"], [role="button"]')];
  const hedef = adaylar.find((e) => e.offsetParent !== null && e.innerText.trim().split("\\n")[0].trim() === ${JSON.stringify(metin)});
  if (!hedef) return false;
  hedef.click();
  return true;
})()`;

async function main() {
  mkdirSync(CIKTI, { recursive: true });
  const profil = mkdtempSync(path.join(tmpdir(), "orbit-ekran-"));
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--remote-debugging-port=9333",
    `--user-data-dir=${profil}`,
    "--no-first-run",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "about:blank",
  ]);
  try {
    let surum = null;
    for (let i = 0; i < 40 && !surum; i++) {
      await bekle(250);
      surum = await fetch("http://127.0.0.1:9333/json/version")
        .then(r => r.json())
        .catch(() => null);
    }
    if (!surum) throw new Error("Chrome açılmadı.");
    const cdp = await cdpBaglan(surum.webSocketDebuggerUrl);

    for (const grup of CEKIMLER) {
      const istenen = grup.cekimler.filter(
        c => !YALNIZ || YALNIZ.includes(c.ad)
      );
      if (!istenen.length) continue;
      // Her hesap ayrı tarayıcı bağlamında: oturum sessionStorage'da.
      const { browserContextId } = await cdp.gonder(
        "Target.createBrowserContext"
      );
      const { targetId } = await cdp.gonder("Target.createTarget", {
        url: "about:blank",
        browserContextId,
      });
      const { sessionId } = await cdp.gonder("Target.attachToTarget", {
        targetId,
        flatten: true,
      });
      await cdp.gonder("Page.enable", {}, sessionId);
      await cdp.gonder(
        "Emulation.setDeviceMetricsOverride",
        {
          width: grup.ekran.width,
          height: grup.ekran.height,
          deviceScaleFactor: 2,
          mobile: grup.ekran.mobile,
        },
        sessionId
      );
      await cdp.gonder(
        "Emulation.setEmulatedMedia",
        {
          features: [{ name: "prefers-reduced-motion", value: "reduce" }],
        },
        sessionId
      );
      // Tema: varsayılan açık (tanıtım sayfası açık renkli).
      await cdp.gonder("Page.navigate", { url: UYGULAMA }, sessionId);
      await bekle(1500);
      await degerlendir(
        cdp,
        sessionId,
        `localStorage.setItem("orbit-tema", ${JSON.stringify(TEMA)}); true`
      );
      await cdp.gonder(
        "Page.navigate",
        { url: await sihirliBaglanti(grup.hesap) },
        sessionId
      );
      await bekle(7000);

      for (const cekim of istenen) {
        const bulundu = await degerlendir(cdp, sessionId, tikla(cekim.sekme));
        if (!bulundu)
          console.warn(
            `  uyarı: "${cekim.sekme}" sekmesi bulunamadı (${cekim.ad}).`
          );
        await bekle(4000);
        // Karşılama/gelişmeler penceresi sonraki tıklamaları örtmesin.
        await degerlendir(
          cdp,
          sessionId,
          `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`
        );
        await bekle(600);
        const sonra = [].concat(cekim.sonra ?? []);
        for (const metin of sonra) {
          const ikinci = await degerlendir(cdp, sessionId, tikla(metin));
          if (!ikinci)
            console.warn(`  uyarı: "${metin}" bulunamadı (${cekim.ad}).`);
          await bekle(3500);
        }
        // Açılan karşılama/gelişmeler pencereleri ekranı kapatmasın.
        if (!cekim.pencere) {
          await degerlendir(
            cdp,
            sessionId,
            `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); window.scrollTo(0, 0); true`
          );
        }
        if (cekim.odak) {
          // Metni taşıyan en küçük öğeyi ekranın ortasına getirir.
          const odaklandi = await degerlendir(
            cdp,
            sessionId,
            `(() => {
              const m = ${JSON.stringify(cekim.odak)};
              const adaylar = [...document.querySelectorAll("body *")].filter(
                (e) => e.offsetParent !== null && e.textContent.trim().startsWith(m)
              );
              const hedef = adaylar[adaylar.length - 1];
              if (!hedef) return false;
              hedef.scrollIntoView({ block: "center" });
              return true;
            })()`
          );
          if (!odaklandi)
            console.warn(`  uyarı: "${cekim.odak}" bulunamadı (${cekim.ad}).`);
        }
        let kesit = null;
        if (cekim.odak && cekim.kirp) {
          kesit = await degerlendir(
            cdp,
            sessionId,
            `(() => {
            const m = ${JSON.stringify(cekim.odak)};
            const adaylar = [...document.querySelectorAll("body *")].filter(
              (e) => e.offsetParent !== null && e.textContent.trim().startsWith(m)
            );
            let kart = adaylar[adaylar.length - 1];
            for (let i = 0; i < ${cekim.kirp}; i++) {
              kart = kart.parentElement?.closest('[class*="rounded"]') ?? kart;
            }
            const r = kart.getBoundingClientRect();
            return { x: r.left + scrollX - 2, y: r.top + scrollY - 2, width: r.width + 4, height: r.height + 4, scale: 1 };
          })()`
          );
        }
        await bekle(800);
        const { data } = await cdp.gonder(
          "Page.captureScreenshot",
          { format: "webp", quality: 82, ...(kesit ? { clip: kesit } : {}) },
          sessionId
        );
        writeFileSync(
          path.join(CIKTI, `${cekim.ad}.webp`),
          Buffer.from(data, "base64")
        );
        console.log(`  ${cekim.ad}.webp`);
      }
      await cdp.gonder("Target.disposeBrowserContext", { browserContextId });
    }
    cdp.kapat();
  } finally {
    chrome.kill();
    await bekle(500);
    rmSync(profil, { recursive: true, force: true, maxRetries: 3 });
  }
}

main().catch(hata => {
  console.error(hata.message);
  process.exitCode = 1;
});
