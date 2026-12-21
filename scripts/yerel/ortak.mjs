// Yerel tohum betiklerinin ortak parçaları: anahtarları okumak, yalnız yerel
// adrese yazmak, HTTP yardımcıları ve hesap işleri.
//
// Bu modülü içe aktaran her betik, API adresi yerel değilse daha bir istek
// atmadan durur: tohumlar bilinen bir şifreyle hesap açar; yerel dışında
// koşmaları bir arka kapı açmak demektir.
//
// Tek istisna demo veritabanıdır (A2, 2026-12-04): herkese açık demo sitesi
// zaten bilinen şifreyle sahte hesaplara girer. İzin yalnız
// `ORBIT_DEMO_TOHUM=1` verilirse ve adres tam olarak demo projesiyse açılır;
// canlı projenin adresi her durumda reddedilir. Bunu koşan tek yer
// `.github/workflows/demo-sifirla.yml`.

import { execSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { tohumHedefiUygunMu } from "./hedef.mjs";

export const VARSAYILAN_SIFRE = "Yerel-Orbit-2026";
export const SIFRE = process.env.ORBIT_YEREL_SIFRE || VARSAYILAN_SIFRE;
export const OPERATOR_EPOSTA = "operator@orbit.test";
const ORIGIN = process.env.ORBIT_TOHUM_ORIGIN || "http://127.0.0.1:5173";

function anahtarlariOku() {
  const ortam = {
    API_URL: process.env.API_URL,
    ANON_KEY: process.env.ANON_KEY,
    SERVICE_ROLE_KEY: process.env.SERVICE_ROLE_KEY,
  };
  if (ortam.API_URL && ortam.ANON_KEY && ortam.SERVICE_ROLE_KEY) return ortam;

  const cli = process.env.SUPABASE_CLI || "npx --yes supabase";
  let cikti;
  try {
    cikti = execSync(`${cli} status -o env`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    console.error(
      "[tohum] `supabase status` çalışmadı. Yerel yığın ayakta mı (`supabase start`)? CLI başka bir yoldaysa SUPABASE_CLI ile verin."
    );
    console.error(String(error.stderr || error.message).slice(0, 400));
    process.exit(1);
  }
  const degerler = Object.fromEntries(
    cikti
      .split(/\r?\n/)
      .map(satir => satir.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map(eslesme => [eslesme[1], eslesme[2]])
  );
  return {
    API_URL: degerler.API_URL,
    // Yeni CLI sürümleri anahtarları PUBLISHABLE_KEY / SECRET_KEY adıyla da verir.
    ANON_KEY: degerler.ANON_KEY || degerler.PUBLISHABLE_KEY,
    SERVICE_ROLE_KEY: degerler.SERVICE_ROLE_KEY || degerler.SECRET_KEY,
  };
}

export const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = anahtarlariOku();
if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY) {
  console.error("[tohum] API adresi veya anahtarlar okunamadı.");
  process.exit(1);
}
if (
  !tohumHedefiUygunMu(
    API_URL,
    process.env.ORBIT_DEMO_TOHUM === "1",
    process.env.ORBIT_PROVA_TOHUM === "1"
  )
) {
  console.error(
    `[tohum] ${API_URL} yerel bir adres değil. Tohum yalnız yerel veritabanına (ORBIT_DEMO_TOHUM=1 ile demo projesine, ORBIT_PROVA_TOHUM=1 ile prova ortamına) yazılır.`
  );
  process.exit(1);
}

// --- HTTP yardımcıları -----------------------------------------------------

export class TohumHatasi extends Error {
  constructor(mesaj, durum) {
    super(mesaj);
    this.durum = durum;
  }
}

export async function cagir(adim, url, secenekler) {
  const yanit = await fetch(url, secenekler);
  const metin = await yanit.text();
  let govde;
  try {
    govde = metin ? JSON.parse(metin) : null;
  } catch {
    govde = metin;
  }
  if (!yanit.ok) {
    throw new TohumHatasi(
      `${adim}: HTTP ${yanit.status} ${JSON.stringify(govde).slice(0, 300)}`,
      yanit.status
    );
  }
  return govde;
}

export const json = (yetki, anahtar = ANON_KEY) => ({
  apikey: anahtar,
  Authorization: `Bearer ${yetki}`,
  "Content-Type": "application/json",
});

export const servis = () => json(SERVICE_ROLE_KEY, SERVICE_ROLE_KEY);

export const tablo = (adim, jeton, yontem, yol, govde) =>
  cagir(adim, `${API_URL}/rest/v1/${yol}`, {
    method: yontem,
    headers: { ...json(jeton), Prefer: "return=representation" },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });

export const rpc = (adim, jeton, fonksiyon, argumanlar = {}) =>
  cagir(adim, `${API_URL}/rest/v1/rpc/${fonksiyon}`, {
    method: "POST",
    headers: json(jeton),
    body: JSON.stringify(argumanlar),
  });

/**
 * Sunucu fonksiyonu çağrısı. Fonksiyonların çağıran başına saatlik sınırı
 * vardır (`internal_begin_function_call`; ör. create-member saatte 60).
 * Büyük yük kurumunda (90 öğretmen) tek yönetici bu sınırı aşar; 429
 * gelirse dakikada bir yeniden denenir, en çok 70 dakika. Reddedilen çağrı
 * iş yapmadığı için yeniden denemek güvenlidir.
 */
export async function edge(adim, jeton, fonksiyon, govde) {
  const bitis = Date.now() + 70 * 60e3;
  for (;;) {
    try {
      const yanit = await cagir(adim, `${API_URL}/functions/v1/${fonksiyon}`, {
        method: "POST",
        headers: {
          ...json(jeton),
          Origin: ORIGIN,
          "Idempotency-Key": randomUUID(),
        },
        body: JSON.stringify(govde),
      });
      return yanit?.data ?? {};
    } catch (error) {
      if (!(error instanceof TohumHatasi) || error.durum !== 429) throw error;
      if (Date.now() > bitis) throw error;
      console.log(
        `[tohum] Fonksiyon sınırına takıldı (${fonksiyon}); 60 sn bekleniyor…`
      );
      await bekle(60e3);
    }
  }
}

const bekle = ms => new Promise(coz => setTimeout(coz, ms));

/**
 * Şifreyle giriş. Yerel GoTrue'nun giriş sınırı 5 dakikada 30'dur
 * (`config.toml` → `auth.rate_limit.sign_in_sign_ups`); 429 gelirse beklenip
 * yeniden denenir, en çok 6 dakika.
 */
export async function girisYap(adim, eposta, sifre = SIFRE) {
  const bitis = Date.now() + 6 * 60e3;
  for (;;) {
    try {
      const oturum = await cagir(
        adim,
        `${API_URL}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ email: eposta, password: sifre }),
        }
      );
      return oturum.access_token;
    } catch (error) {
      if (!(error instanceof TohumHatasi) || error.durum !== 429) throw error;
      if (Date.now() > bitis) throw error;
      console.log(
        `[tohum] Giriş sınırına takıldı (${adim}); 20 sn bekleniyor…`
      );
      await bekle(20e3);
    }
  }
}

export const girisEpostasi = girisNumarasi => `${girisNumarasi}@orbit.invalid`;

// Geçici şifreyle girip ortak yerel şifreye geçer; kilit tetikleyiciyle kalkar.
export async function ilkGiris(ad, girisNumarasi, geciciSifre) {
  const eposta = girisEpostasi(girisNumarasi);
  const jeton = await girisYap(`${ad} ilk giriş`, eposta, geciciSifre);
  await cagir(`${ad} şifre değişimi`, `${API_URL}/auth/v1/user`, {
    method: "PUT",
    headers: json(jeton),
    body: JSON.stringify({ password: SIFRE }),
  });
  await rpc(`${ad} şifre denetim kaydı`, jeton, "log_own_password_change");
  return girisYap(`${ad} yeni şifreyle giriş`, eposta, SIFRE);
}

/** GoTrue'daki bütün kullanıcılar: e-posta → kimlik. */
export async function kullanicilar() {
  const harita = new Map();
  for (let sayfa = 1; ; sayfa++) {
    const yanit = await cagir(
      "kullanıcı listesi",
      `${API_URL}/auth/v1/admin/users?per_page=500&page=${sayfa}`,
      { headers: servis() }
    );
    const liste = yanit.users ?? [];
    for (const kullanici of liste) harita.set(kullanici.email, kullanici.id);
    if (liste.length < 500) return harita;
  }
}

/**
 * Çok hesaplı tohumda ilk girişin yerine geçer: şifreyi servis anahtarıyla
 * ortak yerel şifreye çeker. Şifre değişince kilidi kaldıran tetikleyici
 * (`on_auth_password_changed`) aynen çalışır; 284 hesapla tek tek giriş
 * yapmak giriş sınırına takılırdı. Kendi şifre değişimi denetim kaydı
 * (`log_own_password_change`) bu yolda yazılmaz.
 */
export async function sifreyiAyarla(kullaniciId) {
  await cagir("şifre ayarı", `${API_URL}/auth/v1/admin/users/${kullaniciId}`, {
    method: "PUT",
    headers: servis(),
    body: JSON.stringify({ password: SIFRE }),
  });
}

export async function operatoruHazirla() {
  const mevcut = await kullanicilar();
  let kimlik = mevcut.get(OPERATOR_EPOSTA);
  if (!kimlik) {
    const kullanici = await cagir(
      "operatör hesabı",
      `${API_URL}/auth/v1/admin/users`,
      {
        method: "POST",
        headers: servis(),
        body: JSON.stringify({
          email: OPERATOR_EPOSTA,
          password: SIFRE,
          email_confirm: true,
          user_metadata: { full_name: "Yerel Operatör" },
        }),
      }
    );
    kimlik = kullanici.id;
  }
  await cagir(
    "operatör kaydı",
    `${API_URL}/rest/v1/platform_operators?on_conflict=user_id`,
    {
      method: "POST",
      headers: { ...servis(), Prefer: "resolution=ignore-duplicates" },
      body: JSON.stringify({
        user_id: kimlik,
        note: "Yerel geliştirme tohumu",
      }),
    }
  );
  return girisYap("operatör girişi", OPERATOR_EPOSTA, SIFRE);
}

/**
 * Kurum bazında özellik anahtarının (C6b) denenebilmesi için katalogda tek
 * bir örnek özellik. Katalog canlıda ve demoda yalnız göçle dolar; bu satır
 * yalnız yerel tohumda (ve e2e'de) yazılır, hiçbir kurumda açık değildir.
 */
export async function yerelOrnekOzellik() {
  await cagir("örnek özellik", `${API_URL}/rest/v1/features?on_conflict=key`, {
    method: "POST",
    headers: { ...servis(), Prefer: "resolution=ignore-duplicates" },
    body: JSON.stringify({
      key: "yerel_ornek",
      label: "Yerel örnek özellik",
      description: "Yalnız yerel tohumda: kurum bazında aç/kapa denemesi için.",
    }),
  });
}

/**
 * Demo veritabanında (A2) operatör hesabının şifresini rastgele yapar.
 * Kart hesaplarının şifresi herkese açık; operatör bütün kurumları
 * yönetebildiği için onunki açık kalmamalı. Yerelde çağrılmaz.
 */
export async function operatoruKilitle() {
  const kimlik = (await kullanicilar()).get(OPERATOR_EPOSTA);
  if (!kimlik) return;
  await cagir("operatör kilidi", `${API_URL}/auth/v1/admin/users/${kimlik}`, {
    method: "PUT",
    headers: servis(),
    body: JSON.stringify({ password: randomBytes(32).toString("base64url") }),
  });
}

export async function kurumVarMi(kisaAd) {
  const kurumlar = await cagir(
    "kurum arama",
    `${API_URL}/rest/v1/organizations?slug=eq.${kisaAd}&select=id`,
    { headers: servis() }
  );
  return kurumlar.length > 0;
}

// --- Tarih yardımcıları (Türkiye saati) ------------------------------------

export const bugun = new Date(Date.now() + 3 * 3600e3)
  .toISOString()
  .slice(0, 10);
export const gun = fark =>
  new Date(Date.parse(bugun) + fark * 864e5).toISOString().slice(0, 10);
/** 1 = pazartesi … 7 = pazar. */
export const haftaninGunu = tarih =>
  ((new Date(tarih).getUTCDay() + 6) % 7) + 1;
/**
 * İçinde bulunulan haftanın (pazartesi–pazar) `n`. günü; `n` 1 = pazartesi.
 * "Bu haftanın planı" pazartesi–pazar aralığını gösterir; demo her gece
 * yeniden kurulduğu için haftanın hangi günü olursa olsun bu haftaya iş düşer
 * (A2, 2026-12-05).
 */
export const haftaGunu = n => gun(n - haftaninGunu(bugun));
/** İki ISO tarihten geç olanı: geçmişe düşen "bu hafta" işi bugüne çekilir. */
export const enGec = (a, b) => (a > b ? a : b);
