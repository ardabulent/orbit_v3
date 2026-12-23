// T3 deneyi C: API katmanının ilk hâli (YALNIZ test kurulumu).
//
// Ne yapar:
//   POST /paket/v1   Bir ekranın isteklerini tek istekte alır.
//     • Aynı paketteki tekrar eden istekleri bir kez çalıştırır.
//     • Sınıfa ait iki okumayı (öğretmen adları, ödev sayıları) önbellekten
//       verir. Yetki her pakette kullanıcının kendi kartıyla SQL'e sorulur
//       (katman_izinli); kart geçersizse ya da soru başarısızsa o istekler
//       hata döner (kapalı tarafta kalınır). Katman yetki kararı vermez.
//     • Gerisini olduğu gibi kapıya (api-gw) iletir; RLS her zamanki gibi
//       çalışır. Kişiye özel hiçbir yanıt önbelleğe girmez.
//   GET /durum       Önbellek sayaçları.
//
// Önbellek tazeliği ("ilk girene yük bindirmeden"):
//   • Isıtma: katman açılınca (ve dinleme bağlantısı her yeniden kurulunca)
//     bütün sınıfların öğretmen adları ve son 30 günün ödev sayıları
//     önceden hesaplanır.
//   • Değişince: tetikleyiciler pg_notify('orbit_onbellek') gönderir; ilgili
//     kayıt hemen silinir ve en geç YENIDEN_MS içinde katman tarafından
//     arka planda yeniden hesaplanır (o pencerede aynı sınıfa gelen
//     değişiklikler tek hesapta birleşir). Aradaki istek veritabanından
//     taze okur; eski veri gösterilmez.
//   • Sigorta: SIGORTA_MS'yi geçen kayıt arka planda tazelenir; arka plan
//     da çalışmazsa kayıt SERT_MS'de kendiliğinden düşer.

import postgres from "npm:postgres@3.4.5";

const KAPI = Deno.env.get("KAPI_URL") ?? "http://api-gw:8000";
const SERVIS_ANAHTARI = Deno.env.get("SERVICE_ROLE_KEY") ?? "";
const VT_URL = Deno.env.get("VT_URL") ?? "";
const SIGORTA_MS = Number(Deno.env.get("SIGORTA_MS") ?? "60000");
const SERT_MS = SIGORTA_MS * 2;
const YENIDEN_MS = Number(Deno.env.get("YENIDEN_MS") ?? "1000");
const ESZAMANLI = Number(Deno.env.get("ESZAMANLI") ?? "6");
const ONBELLEK_ACIK = (Deno.env.get("ONBELLEK") ?? "1") === "1";
const EN_COK_ISTEK = 80;

if (!SERVIS_ANAHTARI || !VT_URL) {
  console.error("[katman] SERVICE_ROLE_KEY ve VT_URL gerekli");
  Deno.exit(1);
}

type Istek = { yontem: string; yol: string; govde?: string | null };
type Yanit = { durum: number; govde: string };
type Satir = Record<string, unknown>;
type Kayit = { satirlar: Satir[]; sinif?: string; yazildi: number };

const sayac = {
  paket: 0,
  istek: 0,
  tekrar: 0,
  isabet: 0,
  iska: 0,
  silme: 0,
  yetkiHata: 0,
  arkaPlan: 0,
  isitma: 0,
};

// --- Önbellek -----------------------------------------------------------------
const TURLER = {
  ogretmen_adlari: {
    yol: "/rest/v1/rpc/class_staff_names",
    alan: "target_class_ids",
    veri: "katman_ogretmen_adlari_veri",
    veriAlan: "sinif_kimlikleri",
    anahtar: "class_id",
    disla: [] as string[],
  },
  odev_sayilari: {
    yol: "/rest/v1/rpc/homework_completion_counts",
    alan: "target_homework_ids",
    veri: "katman_odev_sayilari_veri",
    veriAlan: "odev_kimlikleri",
    anahtar: "homework_id",
    disla: ["class_id"],
  },
} as const;
type Tur = keyof typeof TURLER;

const onbellek: Record<Tur, Map<string, Kayit>> = {
  ogretmen_adlari: new Map(),
  odev_sayilari: new Map(),
};
// Silme sırası: tek artan sayaç. Bir okuma başladığında sayaç not edilir;
// okuma sürerken o kimlik, sınıfı ya da türün tamamı silinmişse sonuç
// önbelleğe yazılmaz (eski veri geri yazılmasın).
let sira = 0;
const kimlikSilme = new Map<string, number>();
const sinifSilme = new Map<string, number>();
const hepsiSilme: Record<Tur, number> = {
  ogretmen_adlari: 0,
  odev_sayilari: 0,
};

// Arka planda yeniden hesaplanacaklar (tür → kimlikler).
const kirli: Record<Tur, Set<string>> = {
  ogretmen_adlari: new Set(),
  odev_sayilari: new Set(),
};
let yenidenZamanlayici: number | undefined;

function yenidenHesaplaZamanla() {
  if (yenidenZamanlayici !== undefined) return;
  yenidenZamanlayici = setTimeout(async () => {
    yenidenZamanlayici = undefined;
    for (const tur of Object.keys(TURLER) as Tur[]) {
      const kimlikler = [...kirli[tur]];
      kirli[tur].clear();
      for (let i = 0; i < kimlikler.length; i += 500) {
        try {
          await veriGetir(tur, kimlikler.slice(i, i + 500));
          sayac.arkaPlan += Math.min(500, kimlikler.length - i);
        } catch (hata) {
          console.error("[katman] arka plan hesabı:", String(hata));
        }
      }
    }
  }, YENIDEN_MS);
}

function sil(tur: Tur, kimlik?: string, sinif?: string) {
  sira++;
  sayac.silme++;
  const harita = onbellek[tur];
  const silinen: string[] = [];
  if (!kimlik && !sinif) {
    hepsiSilme[tur] = sira;
    silinen.push(...harita.keys());
    harita.clear();
  }
  if (kimlik) {
    kimlikSilme.set(`${tur}:${kimlik}`, sira);
    if (harita.delete(kimlik)) silinen.push(kimlik);
  }
  if (sinif) {
    sinifSilme.set(sinif, sira);
    for (const [k, v] of harita)
      if (v.sinif === sinif) {
        harita.delete(k);
        silinen.push(k);
      }
  }
  for (const k of silinen) kirli[tur].add(k);
  if (silinen.length > 0) yenidenHesaplaZamanla();
}

// --- Isıtma ve sigorta -----------------------------------------------------------
async function isit() {
  for (const tur of Object.keys(TURLER) as Tur[]) {
    const yanit = await rpc(
      "katman_isitma_kimlikleri",
      { tur },
      `Bearer ${SERVIS_ANAHTARI}`,
      SERVIS_ANAHTARI
    );
    if (!yanit.ok) {
      console.error("[katman] ısıtma listesi alınamadı:", yanit.status);
      continue;
    }
    const kimlikler = (await yanit.json()) as string[];
    for (let i = 0; i < kimlikler.length; i += 500)
      await veriGetir(tur, kimlikler.slice(i, i + 500));
    sayac.isitma += kimlikler.length;
  }
  console.log("[katman] ısıtıldı:", JSON.stringify(boyutlar()));
}

function boyutlar() {
  return Object.fromEntries(
    Object.entries(onbellek).map(([k, v]) => [k, v.size])
  );
}

setInterval(() => {
  const esik = Date.now() - SIGORTA_MS;
  let eski = 0;
  for (const tur of Object.keys(TURLER) as Tur[])
    for (const [k, v] of onbellek[tur])
      if (v.yazildi < esik) {
        kirli[tur].add(k);
        eski++;
      }
  if (eski > 0) yenidenHesaplaZamanla();
}, 10_000);

// --- Bildirim dinleme ------------------------------------------------------------
const vt = postgres(VT_URL, { max: 1, idle_timeout: 0 });
await vt.listen(
  "orbit_onbellek",
  (yuk: string) => {
    const [tur, anahtarTuru, kimlik] = yuk.split(":");
    if (tur === "ogretmen_adlari") {
      if (anahtarTuru === "hepsi") sil("ogretmen_adlari");
      else sil("ogretmen_adlari", kimlik);
    } else if (tur === "odev_sayilari") {
      if (anahtarTuru === "odev") sil("odev_sayilari", kimlik);
      else sil("odev_sayilari", undefined, kimlik);
    }
  },
  () => {
    // İlk bağlanışta ve her yeniden bağlanışta: kopukluk sırasında kaçan
    // bildirim olabilir, önbellek güvenilmez. Boşalt ve yeniden ısıt.
    for (const tur of Object.keys(TURLER) as Tur[]) {
      sira++;
      hepsiSilme[tur] = sira;
      onbellek[tur].clear();
    }
    console.log(
      "[katman] bildirim dinleniyor; önbellek boşaltıldı, ısıtılıyor"
    );
    isit().catch(hata => console.error("[katman] ısıtma:", String(hata)));
  }
);

// --- Kapıya iletme -------------------------------------------------------------------
async function ilet(istek: Istek, baslik: Headers): Promise<Yanit> {
  const h = new Headers();
  for (const ad of [
    "authorization",
    "apikey",
    "content-type",
    "prefer",
    "accept",
    "range",
    "x-client-info",
  ]) {
    const deger = baslik.get(ad);
    if (deger) h.set(ad, deger);
  }
  if (istek.govde != null && !h.has("content-type"))
    h.set("content-type", "application/json");
  try {
    const yanit = await fetch(KAPI + istek.yol, {
      method: istek.yontem,
      headers: h,
      body: istek.govde ?? undefined,
    });
    return { durum: yanit.status, govde: await yanit.text() };
  } catch (hata) {
    return { durum: 502, govde: JSON.stringify({ message: String(hata) }) };
  }
}

async function rpc(
  ad: string,
  govde: unknown,
  yetki: string,
  apikey: string
): Promise<Response> {
  return await fetch(`${KAPI}/rest/v1/rpc/${ad}`, {
    method: "POST",
    headers: {
      authorization: yetki,
      apikey,
      "content-type": "application/json",
    },
    body: JSON.stringify(govde),
  });
}

// --- Önbellekli okuma ------------------------------------------------------------------
const yolda = new Map<string, Promise<void>>();

async function veriGetir(tur: Tur, eksik: string[]) {
  const t = TURLER[tur];
  const basla = sira;
  const yanit = await rpc(
    t.veri,
    { [t.veriAlan]: eksik },
    `Bearer ${SERVIS_ANAHTARI}`,
    SERVIS_ANAHTARI
  );
  if (!yanit.ok) throw new Error(`veri ${yanit.status}`);
  const satirlar = (await yanit.json()) as Satir[];
  if (hepsiSilme[tur] > basla) return; // arada tür tamamen silindi
  const yazildi = Date.now();
  const gruplar = new Map<string, Kayit>(
    eksik.map(k => [k, { satirlar: [], yazildi }])
  );
  for (const s of satirlar) {
    const k = String(s[t.anahtar]);
    const kayit = gruplar.get(k);
    if (!kayit) continue;
    if (typeof s.class_id === "string") kayit.sinif = s.class_id;
    const temiz = { ...s };
    for (const alan of t.disla) delete temiz[alan];
    kayit.satirlar.push(temiz);
  }
  for (const [k, v] of gruplar) {
    if ((kimlikSilme.get(`${tur}:${k}`) ?? 0) > basla) continue;
    if (v.sinif && (sinifSilme.get(v.sinif) ?? 0) > basla) continue;
    onbellek[tur].set(k, v);
  }
}

async function onbellektenOku(
  tur: Tur,
  kimlikler: string[],
  baslik: Headers
): Promise<Yanit> {
  const t = TURLER[tur];
  const yetki = baslik.get("authorization") ?? "";
  const apikey = baslik.get("apikey") ?? "";
  // 1. Yetki: kullanıcının kendi kartıyla, SQL'e bir kez.
  const izinYaniti = await rpc(
    "katman_izinli",
    { tur, kimlikler },
    yetki,
    apikey
  );
  if (!izinYaniti.ok) {
    sayac.yetkiHata++;
    return { durum: izinYaniti.status, govde: await izinYaniti.text() };
  }
  const izinli = new Set((await izinYaniti.json()) as string[]);
  const istenen = kimlikler.filter(k => izinli.has(k));

  // 2. Veri: önbellekten; eksikler tek çağrıda (aynı kimliği aynı anda
  //    isteyen başka paket varsa onun sonucunu bekler).
  const simdi = Date.now();
  const eksik: string[] = [];
  const beklenen: Promise<void>[] = [];
  for (const k of istenen) {
    const kayit = onbellek[tur].get(k);
    if (kayit && simdi - kayit.yazildi < SERT_MS) {
      sayac.isabet++;
      continue;
    }
    sayac.iska++;
    const anahtar = `${tur}:${k}`;
    const bekleyen = yolda.get(anahtar);
    if (bekleyen) beklenen.push(bekleyen);
    else eksik.push(k);
  }
  if (eksik.length > 0) {
    const is = veriGetir(tur, eksik);
    for (const k of eksik) yolda.set(`${tur}:${k}`, is);
    beklenen.push(is);
    is.finally(() => {
      for (const k of eksik)
        if (yolda.get(`${tur}:${k}`) === is) yolda.delete(`${tur}:${k}`);
    }).catch(() => {});
  }
  try {
    await Promise.all(beklenen);
  } catch (hata) {
    return { durum: 502, govde: JSON.stringify({ message: String(hata) }) };
  }

  // 3. Yanıt: PostgREST'in vereceği biçimde.
  const satirlar: Satir[] = [];
  for (const k of istenen) {
    const kayit = onbellek[tur].get(k);
    if (!kayit) {
      // Arada silindi: önbelleği atlayıp doğrudan sor (nadir).
      return await ilet(
        {
          yontem: "POST",
          yol: t.yol,
          govde: JSON.stringify({ [t.alan]: kimlikler }),
        },
        baslik
      );
    }
    satirlar.push(...kayit.satirlar);
  }
  return { durum: 200, govde: JSON.stringify(satirlar) };
}

function onbellekTuru(istek: Istek): { tur: Tur; kimlikler: string[] } | null {
  if (!ONBELLEK_ACIK || istek.yontem !== "POST") return null;
  for (const [tur, t] of Object.entries(TURLER) as [
    Tur,
    (typeof TURLER)[Tur],
  ][]) {
    if (istek.yol !== t.yol) continue;
    try {
      const govde = JSON.parse(istek.govde ?? "{}");
      const kimlikler = govde[t.alan];
      if (!Array.isArray(kimlikler) || kimlikler.length > 1000) return null;
      if (Object.keys(govde).length !== 1) return null;
      return { tur, kimlikler: kimlikler.map(String) };
    } catch {
      return null;
    }
  }
  return null;
}

// --- Paket ------------------------------------------------------------------------------
async function paket(istekler: Istek[], baslik: Headers): Promise<Yanit[]> {
  sayac.paket++;
  sayac.istek += istekler.length;
  const benzersiz = new Map<string, Istek>();
  const sira = istekler.map(i => {
    const anahtar = `${i.yontem} ${i.yol} ${i.govde ?? ""}`;
    // Yalnız okumalar birleştirilir; yazmalar her zaman ayrı ayrı gider.
    const okuma =
      i.yontem === "GET" || i.yontem === "HEAD" || onbellekTuru(i) !== null;
    const tekil = okuma ? anahtar : `${anahtar} #${Math.random()}`;
    if (benzersiz.has(tekil)) sayac.tekrar++;
    else benzersiz.set(tekil, i);
    return tekil;
  });

  const sonuc = new Map<string, Yanit>();
  const kuyruk = [...benzersiz.entries()];
  async function isci() {
    for (let is = kuyruk.shift(); is; is = kuyruk.shift()) {
      const [anahtar, istek] = is;
      const ob = onbellekTuru(istek);
      sonuc.set(
        anahtar,
        ob
          ? await onbellektenOku(ob.tur, ob.kimlikler, baslik)
          : await ilet(istek, baslik)
      );
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(ESZAMANLI, kuyruk.length) }, isci)
  );
  return sira.map(k => sonuc.get(k)!);
}

Deno.serve({ port: 8100, hostname: "0.0.0.0" }, async istek => {
  const url = new URL(istek.url);
  if (istek.method === "GET" && url.pathname === "/durum") {
    return Response.json({ ...sayac, boyut: boyutlar() });
  }
  if (istek.method !== "POST" || url.pathname !== "/paket/v1") {
    return new Response("bulunamadı", { status: 404 });
  }
  let govde: { istekler?: Istek[] };
  try {
    govde = await istek.json();
  } catch {
    return new Response("geçersiz gövde", { status: 400 });
  }
  const liste = govde.istekler;
  if (
    !Array.isArray(liste) ||
    liste.length === 0 ||
    liste.length > EN_COK_ISTEK
  ) {
    return new Response("istek listesi 1–80 öğe olmalı", { status: 400 });
  }
  for (const i of liste) {
    if (
      typeof i?.yontem !== "string" ||
      typeof i?.yol !== "string" ||
      !i.yol.startsWith("/")
    ) {
      return new Response("geçersiz istek", { status: 400 });
    }
    // Yalnız veri ve kimlik yolları; katman başka bir yere aracılık etmez.
    if (!i.yol.startsWith("/rest/v1/") && !i.yol.startsWith("/auth/v1/user")) {
      return new Response("izin verilmeyen yol", { status: 400 });
    }
  }
  if (!istek.headers.get("authorization"))
    return new Response("kimlik yok", { status: 401 });
  const yanitlar = await paket(liste, istek.headers);
  return Response.json({ yanitlar });
});

setInterval(() => console.log("[katman]", JSON.stringify(sayac)), 60_000);
console.log(
  `[katman] 8100'de dinliyor; önbellek ${ONBELLEK_ACIK ? "açık" : "kapalı"}, sigorta ${SIGORTA_MS} ms`
);
