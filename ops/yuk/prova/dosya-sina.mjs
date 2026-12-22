// T6 işlev testi: dosya yükleme test kopyasında (kendi compose dosyamızın dosya deposu).
// Öğretmen sınıf belgesi yükler → öğrenci görür ve indirir (bayt bayt aynı) → veli görmez →
// öğrenci belge yükleyemez → 10 MB'tan büyük ve izinsiz türdeki dosya reddedilir.
// Kullanım (sunucuda): source $KOK/ortam.sh; node ops/yuk/prova/dosya-sina.mjs
// Tek kurumlu tohum gerekir (ops/yuk/prova/e2e-sifirla.sh).
import { randomUUID } from "node:crypto";

const { API_URL: API, ANON_KEY: ANON, ORBIT_YEREL_SIFRE: SIFRE } = process.env;
if (!API || !/^http:\/\/127\.0\.0\.1[:/]/.test(API)) {
  console.error("[dosya] API_URL 127.0.0.1 değil; durdu.");
  process.exit(2);
}
const KOVA = "class-files";
let hata = 0;
const sonuc = (ad, kosul, ayrinti = "") => {
  if (!kosul) hata++;
  console.log(
    `${kosul ? "geçti" : "KALDI"} · ${ad}${ayrinti ? ` (${ayrinti})` : ""}`
  );
};

async function giris(no) {
  const y = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${no}@orbit.invalid`, password: SIFRE }),
  });
  const v = await y.json();
  if (!v.access_token) throw new Error(`${no} giremedi: ${y.status}`);
  return v.access_token;
}
const baslik = (jeton, ek = {}) => ({
  apikey: ANON,
  Authorization: `Bearer ${jeton}`,
  ...ek,
});
async function rpc(jeton, ad, govde) {
  const y = await fetch(`${API}/rest/v1/rpc/${ad}`, {
    method: "POST",
    headers: baslik(jeton, { "Content-Type": "application/json" }),
    body: JSON.stringify(govde),
  });
  return { durum: y.status, veri: await y.json().catch(() => null) };
}
async function yukle(jeton, yol, bayt, tur) {
  const y = await fetch(`${API}/storage/v1/object/${KOVA}/${yol}`, {
    method: "POST",
    headers: baslik(jeton, { "Content-Type": tur, "x-upsert": "false" }),
    body: bayt,
  });
  return y.status;
}

const ogretmen = await giris("10001001");
const ogrenci = await giris("10001003");
const veli = await giris("10001004");

// Öğretmenin ders verdiği ve öğrencinin kayıtlı olduğu sınıf.
const siniflar = await (
  await fetch(
    `${API}/rest/v1/class_enrollments?select=class_id,classes(organization_id)&limit=1`,
    {
      headers: baslik(ogrenci),
    }
  )
).json();
const sinif = siniflar[0]?.class_id;
const kurum = siniflar[0]?.classes?.organization_id;
sonuc("öğrencinin sınıfı bulundu", Boolean(sinif && kurum));

// Geçerli küçük bir PDF.
const pdf = Buffer.from(
  "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n" +
    "T6 dosya sınaması ".repeat(200),
  "utf8"
);
const yol = `${kurum}/${sinif}/${randomUUID()}.pdf`;
sonuc(
  "öğretmen belgeyi depoya yükler",
  (await yukle(ogretmen, yol, pdf, "application/pdf")) === 200
);
const kayit = await rpc(ogretmen, "add_class_file", {
  target_class_id: sinif,
  resource_title: "T6 dosya sınaması",
  object_path: yol,
  original_name: "t6-sinama.pdf",
});
sonuc(
  "öğretmen belge kaydını yazar",
  kayit.durum === 200,
  `HTTP ${kayit.durum}`
);
const kimlik = kayit.veri;

const liste = await rpc(ogrenci, "my_class_resources", {});
const gorunen =
  Array.isArray(liste.veri) && liste.veri.find(k => k.id === kimlik);
sonuc("öğrenci belgeyi listesinde görür", Boolean(gorunen));

const ac = await rpc(ogrenci, "open_class_resource", {
  target_resource_id: kimlik,
});
const depoYolu = Array.isArray(ac.veri)
  ? ac.veri[0]?.storage_path
  : ac.veri?.storage_path;
const imza = await fetch(`${API}/storage/v1/object/sign/${KOVA}/${depoYolu}`, {
  method: "POST",
  headers: baslik(ogrenci, { "Content-Type": "application/json" }),
  body: JSON.stringify({ expiresIn: 300 }),
});
const imzaVeri = await imza.json().catch(() => ({}));
let ayni = false;
if (imzaVeri.signedURL) {
  const indir = await fetch(`${API}/storage/v1${imzaVeri.signedURL}`);
  ayni = Buffer.from(await indir.arrayBuffer()).equals(pdf);
}
sonuc("öğrenci beş dakikalık bağlantıyla indirir, dosya bayt bayt aynı", ayni);

const veliListe = await rpc(veli, "my_class_resources", {});
const veliGorur =
  Array.isArray(veliListe.veri) && veliListe.veri.some(k => k.id === kimlik);
sonuc("veli sınıf belgesini görmez (U4 kararı)", !veliGorur);
const veliImza = await fetch(`${API}/storage/v1/object/sign/${KOVA}/${yol}`, {
  method: "POST",
  headers: baslik(veli, { "Content-Type": "application/json" }),
  body: JSON.stringify({ expiresIn: 300 }),
});
sonuc(
  "veli dosyaya bağlantı alamaz",
  veliImza.status >= 400,
  `HTTP ${veliImza.status}`
);

const ogrenciYukle = await yukle(
  ogrenci,
  `${kurum}/${sinif}/${randomUUID()}.pdf`,
  pdf,
  "application/pdf"
);
sonuc(
  "öğrenci sınıf belgesi yükleyemez",
  ogrenciYukle >= 400,
  `HTTP ${ogrenciYukle}`
);

const buyuk = Buffer.alloc(11 * 1024 * 1024, 0x20);
buyuk.write("%PDF-1.4\n");
const buyukDurum = await yukle(
  ogretmen,
  `${kurum}/${sinif}/${randomUUID()}.pdf`,
  buyuk,
  "application/pdf"
);
sonuc(
  "10 MB'tan büyük dosya reddedilir",
  buyukDurum >= 400,
  `HTTP ${buyukDurum}`
);

const exe = await yukle(
  ogretmen,
  `${kurum}/${sinif}/${randomUUID()}.exe`,
  Buffer.from("MZ"),
  "application/x-msdownload"
);
sonuc("izinsiz tür (exe) reddedilir", exe >= 400, `HTTP ${exe}`);

console.log(hata ? `[dosya] ${hata} adım kaldı` : "[dosya] hepsi geçti");
process.exit(hata ? 1 : 0);
