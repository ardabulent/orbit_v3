// İki barındırmayı yan yana karşılaştırır (C1b, 2026-12-05): aynı yollar
// aynı durum kodunu ve aynı güvenlik başlıklarını almalı.
//
// Kullanım:
//   node scripts/barindirma/karsilastir.mjs <beklenen-adres> <denenen-adres>
//   node scripts/barindirma/karsilastir.mjs https://orbit-v3-kappa.vercel.app http://127.0.0.1:8799
//   node scripts/barindirma/karsilastir.mjs https://orbit-v3-kappa.vercel.app https://orbit-v3.ardaabulent71.workers.dev
//
// Yalnız GET isteği atar; hiçbir şey yazmaz. Fark varsa 1 ile çıkar.

const [beklenen, denenen] = process.argv
  .slice(2)
  .map(a => a?.replace(/\/$/, ""));
if (!beklenen || !denenen) {
  console.error("Kullanım: karsilastir.mjs <beklenen-adres> <denenen-adres>");
  process.exit(2);
}

// Bilinen yollar `client/src/lib/hostingConfig.ts` SPA_ROUTES ile aynı.
const YOLLAR = [
  "/",
  "/sifre-sifirla",
  "/sifre-belirle?kod=deneme",
  "/platform",
  "/404",
  "/olmayan-sayfa",
  "/sifre-sifirla/",
  "/SIFRE-SIFIRLA",
  "/robots.txt",
  "/orbit-icon.svg",
  "/_headers",
  "/_redirects",
];

const BASLIKLAR = [
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "strict-transport-security",
];

async function iste(kok, yol) {
  const yanit = await fetch(kok + yol, { redirect: "manual" });
  const govde = await yanit.text();
  return {
    durum: yanit.status,
    konum: yanit.headers.get("location"),
    basliklar: Object.fromEntries(
      BASLIKLAR.map(b => [b, yanit.headers.get(b)])
    ),
    onbellek: yanit.headers.get("cache-control"),
    uygulamaMi: govde.includes('<div id="root"'),
    govde,
  };
}

/** Her sitenin kendi ana dosyası: adlar derlemeye göre değişir. */
function paketYolu(html) {
  return html.match(/\/assets\/index-[^"]+\.js/)?.[0] ?? null;
}

let fark = 0;
const yaz = (tamam, metin) => {
  if (!tamam) fark++;
  console.log(`${tamam ? "✅" : "❌"} ${metin}`);
};

for (const yol of YOLLAR) {
  const [a, b] = await Promise.all([iste(beklenen, yol), iste(denenen, yol)]);
  yaz(
    a.durum === b.durum && a.uygulamaMi === b.uygulamaMi,
    `${yol}: durum ${a.durum} / ${b.durum}, uygulama ${a.uygulamaMi} / ${b.uygulamaMi}` +
      (b.konum ? ` (yönlendirme: ${b.konum})` : "")
  );
  for (const baslik of BASLIKLAR) {
    if (a.basliklar[baslik] !== b.basliklar[baslik]) {
      yaz(
        false,
        `${yol}: ${baslik}\n     beklenen: ${a.basliklar[baslik]}\n     denenen:  ${b.basliklar[baslik]}`
      );
    }
  }
}

// Paket dosyası: her site kendi ana dosyasını uzun önbellekle sunmalı.
const [anaA, anaB] = await Promise.all([
  iste(beklenen, "/"),
  iste(denenen, "/"),
]);
for (const [ad, kok, ana] of [
  ["beklenen", beklenen, anaA],
  ["denenen", denenen, anaB],
]) {
  const yol = paketYolu(ana.govde);
  if (!yol) {
    yaz(false, `${ad}: ana sayfada paket dosyası bulunamadı`);
    continue;
  }
  const paket = await iste(kok, yol);
  yaz(
    paket.durum === 200 &&
      paket.onbellek === "public, max-age=31536000, immutable",
    `${ad} ${yol}: durum ${paket.durum}, önbellek ${paket.onbellek}`
  );
}

console.log(fark === 0 ? "\nFark yok." : `\n${fark} fark var.`);
process.exit(fark === 0 ? 0 : 1);
