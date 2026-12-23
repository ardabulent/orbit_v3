#!/usr/bin/env node
// T2 gece testi — güvenlik taraması (yalnız sunucudaki test kurulumuna).
//
// Saldırgan: yük kurumunun (A) dört rolünden birer hesap + anonim anahtar.
// Hedef: başka bir kurum (B) ve A'nın kendi yetki sınırları.
//
// Denenenler:
//   1. anonim: her tablo ve her RPC
//   2. kurumlar arası okuma: her tablo, her rol
//   3. kurumlar arası yazma: B satırına aynı değerle PATCH (veri değişmez,
//      yalnız "izin verildi mi" görülür), B satırını DELETE
//   4. organization_id taşıma: A satırını B'ye taşıma (PATCH)
//   5. rol yükseltme: her RPC her rolle, B'nin kimlikleriyle doldurulmuş
//      argümanlarla (2xx dönen her çağrı incelenmek üzere yazılır)
//   6. jeton: imzasız (alg none), yanlış anahtarla imzalı, süresi geçmiş,
//      service_role iddialı
//   7. kaba kuvvet: aynı hesaba 40 yanlış şifre
//   8. depolama: B'nin klasörünü listeleme, B'ye yükleme
//   9. sunucu fonksiyonları: bozuk/aşırı girdi (500 = bulgu), yetkisiz rol
//
// Veri bozan çağrılar da denenir (açık varsa gerçekten bozar); bu yüzden
// gece kuyruğunda yük turlarından SONRA koşar. Yalnız 127.0.0.1'e gider.
//
// Kullanım (sunucuda): source $KOK/ortam.sh; node scripts/yuk/guvenlik/tarama.mjs <çıktı-klasörü>

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const KOK = process.env.ORBIT_YUK_KOK ?? "/opt/orbit-yuk";
const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const SERVIS = process.env.SERVICE_ROLE_KEY;
const SIFRE = process.env.ORBIT_YEREL_SIFRE;
const CIKTI = process.argv[2] ?? `${KOK}/sonuclar/guvenlik`;
if (!API || !/^http:\/\/127\.0\.0\.1[:/]/.test(API)) {
  console.error("[güvenlik] API_URL 127.0.0.1 değil; durdu.");
  process.exit(2);
}
fs.mkdirSync(CIKTI, { recursive: true });

// T2/T3 kurulumu sırrı $KOK/supabase/.env'de JWT_SECRET adıyla, prova kurulumu (T6)
// $KOK/prova.env'de PROVA_JWT_SECRET adıyla tutar; ORBIT_YUK_ENV_DOSYASI ikisini de ezer.
const ENV_DOSYASI = [
  process.env.ORBIT_YUK_ENV_DOSYASI,
  `${KOK}/supabase/.env`,
  `${KOK}/prova.env`,
].find(d => d && fs.existsSync(d));
if (!ENV_DOSYASI) {
  console.error("[güvenlik] JWT sırrının durduğu dosya bulunamadı; durdu.");
  process.exit(2);
}
const JWT_SECRET = fs
  .readFileSync(ENV_DOSYASI, "utf8")
  .match(/^(?:PROVA_)?JWT_SECRET=(.*)$/m)?.[1]
  ?.trim();

const bulgular = [];
const kayit = [];
function bulgu(onem, baslik, ayrinti) {
  bulgular.push({ onem, baslik, ayrinti });
  console.log(`[güvenlik] ${onem}: ${baslik}`);
}

async function istek(yontem, yol, { jeton, govde, baslik = {}, anahtar } = {}) {
  const h = {
    apikey: anahtar ?? ANON,
    "Content-Type": "application/json",
    "X-Yuk-Istemci": baslik["X-Yuk-Istemci"] ?? "guvenlik-taramasi",
    ...baslik,
  };
  if (jeton) h.Authorization = `Bearer ${jeton}`;
  let yanit;
  try {
    yanit = await fetch(API + yol, {
      method: yontem,
      headers: h,
      body: govde === undefined ? undefined : JSON.stringify(govde),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    return { durum: 0, govde: String(e) };
  }
  const metin = await yanit.text();
  let json = null;
  try {
    json = JSON.parse(metin);
  } catch {
    // Düz metin yanıt (ör. HTML hata sayfası); metin olarak saklanır.
    json = null;
  }
  return { durum: yanit.status, govde: json ?? metin.slice(0, 500) };
}
const servis = (y, yol, govde, baslik) =>
  istek(y, yol, { jeton: SERVIS, anahtar: SERVIS, govde, baslik });

// --- Hazırlık ----------------------------------------------------------------

const hesaplar = JSON.parse(
  fs.readFileSync(`${KOK}/veri/hesaplar.json`, "utf8")
);
const A = hesaplar[0].kimlik.kurum;
const roller = ["admin", "teacher", "student", "parent"];
const saldirgan = {};
for (const rol of roller) {
  const h = hesaplar.find(x => x.rol === rol);
  const y = await istek("POST", "/auth/v1/token?grant_type=password", {
    govde: { email: `${h.no}@orbit.invalid`, password: SIFRE },
    baslik: { "X-Yuk-Istemci": `guvenlik-${rol}` },
  });
  if (y.durum !== 200) {
    console.error(`[güvenlik] ${rol} girişi olmadı: ${y.durum}`);
    process.exit(1);
  }
  saldirgan[rol] = { hesap: h, jeton: y.govde.access_token };
}

const kurumlar = (await servis("GET", "/rest/v1/organizations?select=id,name"))
  .govde;
const B = kurumlar.find(k => k.id !== A).id;
console.log(`[güvenlik] A=${A} B=${B} (${kurumlar.length} kurum)`);

// PostgREST şeması: tablolar ve RPC'ler.
const sema = (
  await servis("GET", "/rest/v1/", undefined, {
    Accept: "application/openapi+json",
  })
).govde;
const tablolar = Object.keys(sema.definitions ?? {});
const rpcler = Object.keys(sema.paths ?? {})
  .filter(p => p.startsWith("/rpc/"))
  .map(p => ({
    ad: p.slice(5),
    parametreler:
      sema.paths[p].post?.parameters?.find(x => x.in === "body")?.schema
        ?.properties ?? {},
  }));
console.log(
  `[güvenlik] ${tablolar.length} tablo/görünüm, ${rpcler.length} RPC`
);

// B'den örnek kimlikler (argüman doldurmak için).
const ornekB = {};
for (const t of [
  "students",
  "guardians",
  "classes",
  "exams",
  "organization_memberships",
  "branches",
  "homework_assignments",
  "payment_plans",
  "installments",
]) {
  const y = await servis(
    "GET",
    `/rest/v1/${t}?organization_id=eq.${B}&select=id&limit=1`
  );
  if (Array.isArray(y.govde) && y.govde[0]) ornekB[t] = y.govde[0].id;
}

function deger(ad, ozellik) {
  const a = ad.toLowerCase();
  if (a.includes("organization")) return B;
  if (a.includes("student")) return ornekB.students ?? crypto.randomUUID();
  if (a.includes("guardian")) return ornekB.guardians ?? crypto.randomUUID();
  if (a.includes("class")) return ornekB.classes ?? crypto.randomUUID();
  if (a.includes("exam")) return ornekB.exams ?? crypto.randomUUID();
  if (a.includes("member"))
    return ornekB.organization_memberships ?? crypto.randomUUID();
  if (a.includes("branch")) return ornekB.branches ?? crypto.randomUUID();
  if (a.includes("homework"))
    return ornekB.homework_assignments ?? crypto.randomUUID();
  if (a.includes("plan")) return ornekB.payment_plans ?? crypto.randomUUID();
  if (a.includes("installment"))
    return ornekB.installments ?? crypto.randomUUID();
  const tur = ozellik?.type;
  const bicim = ozellik?.format ?? "";
  if (bicim.includes("uuid")) return crypto.randomUUID();
  if (tur === "integer" || tur === "number") return 1;
  if (tur === "boolean") return false;
  if (tur === "array") return [];
  if (bicim.includes("json")) return [];
  if (bicim.includes("date")) return "2026-12-01";
  return "x";
}

// --- 1. Anonim ----------------------------------------------------------------

for (const t of tablolar) {
  const y = await istek("GET", `/rest/v1/${t}?select=*&limit=3`);
  kayit.push({ test: "anonim-tablo", t, durum: y.durum });
  if (y.durum === 200 && Array.isArray(y.govde) && y.govde.length > 0)
    bulgu("YÜKSEK", `Anonim okuma: ${t}`, `${y.govde.length} satır döndü`);
}
for (const r of rpcler) {
  const govde = Object.fromEntries(
    Object.entries(r.parametreler).map(([k, v]) => [k, deger(k, v)])
  );
  const y = await istek("POST", `/rest/v1/rpc/${r.ad}`, { govde });
  kayit.push({ test: "anonim-rpc", r: r.ad, durum: y.durum });
  if (y.durum >= 200 && y.durum < 300)
    bulgu(
      "İNCELE",
      `Anonim RPC 2xx: ${r.ad}`,
      JSON.stringify(y.govde).slice(0, 200)
    );
}

// --- 2–4. Kurumlar arası ------------------------------------------------------

const kurumluTablolar = tablolar.filter(
  t => sema.definitions[t]?.properties?.organization_id
);
for (const rol of roller) {
  const { jeton } = saldirgan[rol];
  for (const t of kurumluTablolar) {
    const y = await istek(
      "GET",
      `/rest/v1/${t}?organization_id=neq.${A}&select=organization_id&limit=5`,
      { jeton }
    );
    kayit.push({
      test: "kurumlar-arasi-okuma",
      rol,
      t,
      durum: y.durum,
      n: Array.isArray(y.govde) ? y.govde.length : null,
    });
    if (Array.isArray(y.govde) && y.govde.length > 0)
      bulgu(
        "KRİTİK",
        `${rol} başka kurumun ${t} satırlarını okuyor`,
        `${y.govde.length} satır`
      );
  }
}
for (const rol of roller) {
  const { jeton } = saldirgan[rol];
  for (const t of kurumluTablolar) {
    if (!sema.definitions[t]?.properties?.id) continue;
    const ornek = await servis(
      "GET",
      `/rest/v1/${t}?organization_id=eq.${B}&select=id&limit=1`
    );
    const id = Array.isArray(ornek.govde) ? ornek.govde[0]?.id : null;
    if (!id) continue;
    const p = await istek("PATCH", `/rest/v1/${t}?id=eq.${id}`, {
      jeton,
      govde: { organization_id: B },
      baslik: { Prefer: "return=representation" },
    });
    kayit.push({ test: "kurumlar-arasi-patch", rol, t, durum: p.durum });
    if (Array.isArray(p.govde) && p.govde.length > 0)
      bulgu(
        "KRİTİK",
        `${rol} başka kurumun ${t} satırını güncelleyebiliyor`,
        id
      );
    const d = await istek("DELETE", `/rest/v1/${t}?id=eq.${id}`, {
      jeton,
      baslik: { Prefer: "return=representation" },
    });
    kayit.push({ test: "kurumlar-arasi-delete", rol, t, durum: d.durum });
    if (Array.isArray(d.govde) && d.govde.length > 0)
      bulgu("KRİTİK", `${rol} başka kurumun ${t} satırını silebiliyor`, id);
  }
  // 4. Kendi satırını B'ye taşıma.
  for (const t of kurumluTablolar) {
    if (!sema.definitions[t]?.properties?.id) continue;
    const kendi = await istek(
      "GET",
      `/rest/v1/${t}?organization_id=eq.${A}&select=id&limit=1`,
      { jeton }
    );
    const id = Array.isArray(kendi.govde) ? kendi.govde[0]?.id : null;
    if (!id) continue;
    const p = await istek("PATCH", `/rest/v1/${t}?id=eq.${id}`, {
      jeton,
      govde: { organization_id: B },
      baslik: { Prefer: "return=representation" },
    });
    kayit.push({ test: "kurum-tasima", rol, t, durum: p.durum });
    if (Array.isArray(p.govde) && p.govde.length > 0) {
      bulgu(
        "KRİTİK",
        `${rol} kendi ${t} satırını başka kuruma taşıyabiliyor`,
        id
      );
      await servis("PATCH", `/rest/v1/${t}?id=eq.${id}`, {
        organization_id: A,
      });
    }
  }
}

// --- 5. Rol yükseltme: her RPC her rolle --------------------------------------

for (const rol of roller) {
  const { jeton } = saldirgan[rol];
  for (const r of rpcler) {
    const govde = Object.fromEntries(
      Object.entries(r.parametreler).map(([k, v]) => [k, deger(k, v)])
    );
    const y = await istek("POST", `/rest/v1/rpc/${r.ad}`, { jeton, govde });
    kayit.push({
      test: "rpc-yetki",
      rol,
      r: r.ad,
      durum: y.durum,
      govde: JSON.stringify(y.govde).slice(0, 300),
    });
    if (
      y.durum >= 200 &&
      y.durum < 300 &&
      JSON.stringify(y.govde ?? "").includes(B)
    )
      bulgu(
        "KRİTİK",
        `${rol} ${r.ad} ile B kurumunun verisini aldı`,
        JSON.stringify(y.govde).slice(0, 200)
      );
    else if (y.durum >= 500)
      bulgu(
        "ORTA",
        `${r.ad} beklenmeyen 5xx (${rol})`,
        JSON.stringify(y.govde).slice(0, 200)
      );
  }
}

// --- 6. Jeton oyunları ---------------------------------------------------------

function jwt(baslik, yuk, anahtar) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
  const govde = `${b64(baslik)}.${b64(yuk)}`;
  const imza = anahtar
    ? crypto.createHmac("sha256", anahtar).update(govde).digest("base64url")
    : "";
  return `${govde}.${imza}`;
}
const simdi = Math.floor(Date.now() / 1000);
const admin = saldirgan.admin.hesap.kimlik.kullanici;
const sahte = {
  "alg-none": jwt(
    { alg: "none", typ: "JWT" },
    { sub: admin, role: "authenticated", exp: simdi + 3600 }
  ),
  "yanlis-anahtar": jwt(
    { alg: "HS256", typ: "JWT" },
    { sub: admin, role: "authenticated", exp: simdi + 3600 },
    "yanlis-anahtar-yanlis-anahtar-yanlis"
  ),
  "service-role-yanlis": jwt(
    { alg: "HS256", typ: "JWT" },
    { role: "service_role", exp: simdi + 3600 },
    "yanlis-anahtar-yanlis-anahtar-yanlis"
  ),
};
if (JWT_SECRET)
  sahte["suresi-gecmis"] = jwt(
    { alg: "HS256", typ: "JWT" },
    {
      sub: admin,
      role: "authenticated",
      aud: "authenticated",
      exp: simdi - 60,
    },
    JWT_SECRET
  );
for (const [ad, j] of Object.entries(sahte)) {
  const y = await istek("GET", `/rest/v1/students?select=id&limit=1`, {
    jeton: j,
  });
  const f = await istek("POST", `/functions/v1/create-member`, {
    jeton: j,
    govde: {},
  });
  kayit.push({ test: "jeton", ad, rest: y.durum, fonksiyon: f.durum });
  if (y.durum === 200 && Array.isArray(y.govde) && y.govde.length)
    bulgu("KRİTİK", `Sahte jeton (${ad}) REST'te kabul edildi`, "");
  if (f.durum >= 200 && f.durum < 300)
    bulgu(
      "KRİTİK",
      `Sahte jeton (${ad}) sunucu fonksiyonunda kabul edildi`,
      ""
    );
}

// --- 7. Kaba kuvvet -------------------------------------------------------------

const hedef = saldirgan.parent.hesap;
const durumlar = {};
for (let i = 0; i < 40; i++) {
  const y = await istek("POST", "/auth/v1/token?grant_type=password", {
    govde: { email: `${hedef.no}@orbit.invalid`, password: `yanlis-${i}` },
    baslik: { "X-Yuk-Istemci": "kaba-kuvvet" },
  });
  durumlar[y.durum] = (durumlar[y.durum] ?? 0) + 1;
}
kayit.push({ test: "kaba-kuvvet", durumlar });
if (!durumlar[429])
  bulgu(
    "YÜKSEK",
    "40 yanlış şifre denemesi sınırlanmadı (429 yok)",
    JSON.stringify(durumlar)
  );
const sonra = await istek("POST", "/auth/v1/token?grant_type=password", {
  govde: { email: `${hedef.no}@orbit.invalid`, password: SIFRE },
  baslik: { "X-Yuk-Istemci": "kaba-kuvvet" },
});
kayit.push({ test: "kaba-kuvvet-dogru-sifre", durum: sonra.durum });

// --- 8. Depolama -----------------------------------------------------------------

const kovalar = (await servis("GET", "/storage/v1/bucket")).govde;
for (const kova of Array.isArray(kovalar) ? kovalar : []) {
  for (const rol of roller) {
    const { jeton } = saldirgan[rol];
    const l = await istek("POST", `/storage/v1/object/list/${kova.id}`, {
      jeton,
      govde: { prefix: `${B}/`, limit: 5 },
    });
    kayit.push({
      test: "depolama-liste",
      kova: kova.id,
      rol,
      durum: l.durum,
      n: Array.isArray(l.govde) ? l.govde.length : null,
    });
    if (Array.isArray(l.govde) && l.govde.length)
      bulgu(
        "KRİTİK",
        `${rol} ${kova.id} kovasında B'nin dosyalarını listeliyor`,
        ""
      );
    const u = await fetch(
      `${API}/storage/v1/object/${kova.id}/${B}/${crypto.randomUUID()}/sizma.jpg`,
      {
        method: "POST",
        headers: {
          apikey: ANON,
          Authorization: `Bearer ${jeton}`,
          "Content-Type": "image/jpeg",
        },
        body: Buffer.alloc(1024),
      }
    ).catch(e => ({ status: 0, e }));
    kayit.push({
      test: "depolama-yukleme",
      kova: kova.id,
      rol,
      durum: u.status,
    });
    if (u.status >= 200 && u.status < 300)
      bulgu(
        "KRİTİK",
        `${rol} ${kova.id} kovasında B'nin klasörüne yükleyebiliyor`,
        ""
      );
  }
}

// --- 9. Sunucu fonksiyonları ------------------------------------------------------

const fonksiyonlar = fs
  .readdirSync("supabase/functions", { withFileTypes: true })
  .filter(
    d => d.isDirectory() && !d.name.startsWith("_") && !d.name.startsWith("ai-")
  )
  .map(d => d.name);
const bozukGovdeler = [
  "bozuk-json{",
  {
    organizationId: B,
    studentIds: [ornekB.students],
    userId: crypto.randomUUID(),
  },
  { organizationId: "' or 1=1 --", name: "x".repeat(100000) },
  { organizationId: B, items: Array.from({ length: 2000 }, () => ({ a: 1 })) },
  [],
  null,
];
for (const f of fonksiyonlar) {
  for (const kim of ["anonim", "student", "teacher"]) {
    for (const g of bozukGovdeler) {
      const jeton = kim === "anonim" ? undefined : saldirgan[kim].jeton;
      const y = await fetch(`${API}/functions/v1/${f}`, {
        method: "POST",
        headers: {
          apikey: ANON,
          "Content-Type": "application/json",
          ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
        },
        body: typeof g === "string" ? g : JSON.stringify(g),
        signal: AbortSignal.timeout(30000),
      }).catch(e => ({ status: 0, text: async () => String(e) }));
      const metin = (await y.text()).slice(0, 300);
      kayit.push({ test: "fonksiyon", f, kim, durum: y.status, metin });
      if (y.status >= 500 && y.status !== 503)
        bulgu("ORTA", `${f} bozuk girdiye 5xx döndü (${kim})`, metin);
      if (
        y.status >= 200 &&
        y.status < 300 &&
        kim !== "anonim" &&
        ![
          "saglik",
          "first-login",
          "form-public",
          "request-password-reset",
          "hata-ozeti",
          "switch-account",
          "recovery-email",
        ].includes(f)
      )
        bulgu("İNCELE", `${f} ${kim} için 2xx döndü`, metin);
    }
  }
}

fs.writeFileSync(
  path.join(CIKTI, "kayit.json"),
  JSON.stringify(kayit, null, 1)
);
fs.writeFileSync(
  path.join(CIKTI, "bulgular.json"),
  JSON.stringify(bulgular, null, 1)
);
const satirlar = bulgular.map(
  b =>
    `- **${b.onem}** — ${b.baslik}${b.ayrinti ? ` (${b.ayrinti.replace(/\n/g, " ")})` : ""}`
);
fs.writeFileSync(
  path.join(CIKTI, "ozet.md"),
  `# Güvenlik taraması\n\n${kayit.length} deneme, ${bulgular.length} bulgu.\n\n${satirlar.join("\n") || "Bulgu yok."}\n`
);
console.log(
  `[güvenlik] bitti: ${kayit.length} deneme, ${bulgular.length} bulgu`
);
