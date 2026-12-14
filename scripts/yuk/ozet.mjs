// T2 yük testi: sonuç klasörünü okuyup Markdown özet üretir (rapor, T2c).
//
// Beklenen düzen (`ops/yuk/kos.sh` böyle yazar):
//   <kok>/<tur>/tur.json, kiyas.json
//   <kok>/<tur>/<senaryo>/k6-ozet.json, sunucu-ozet.json, k6.csv.gz,
//                          pahali-sorgular.csv
//
// Kullanım: node scripts/yuk/ozet.mjs <kok> > ozet.md
import {
  createReadStream,
  existsSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { constants as zlibSabitleri, createGunzip } from "node:zlib";
import {
  basamakPencereleri,
  degerlendir,
  dirsek,
  hukum,
  tablo,
  yuzdelik,
} from "./ozetKurallari.mjs";

const KOK = process.argv[2];
if (!KOK) {
  console.error("Kullanım: node scripts/yuk/ozet.mjs <sonuç-kökü>");
  process.exit(1);
}
const oku = yol =>
  existsSync(yol) ? JSON.parse(readFileSync(yol, "utf8")) : null;
const klasorler = yol =>
  readdirSync(yol, { withFileTypes: true })
    .filter(g => g.isDirectory())
    .map(g => g.name)
    .sort();

/**
 * Merdivenin basamak basamak okuma p95'i ve hata oranı (k6 CSV'sinden).
 * CSV açılınca yarım gigabaytı geçer: satır satır akışla okunur. Koşu
 * sürerken dosya yarımdır; yarım sıkıştırma da okunur (SYNC_FLUSH).
 */
async function merdivenBasamaklari(klasor, kisiler, basamakSn = 300) {
  const dosya = join(klasor, "k6.csv.gz");
  if (!existsSync(dosya)) return null;
  const akis = createReadStream(dosya).pipe(
    createGunzip({ finishFlush: zlibSabitleri.Z_SYNC_FLUSH })
  );
  akis.on("error", () => akis.emit("end"));
  let ad, zaman, deger;
  let ilk = Infinity;
  const kayitlar = [];
  for await (const satir of createInterface({
    input: akis,
    crlfDelay: Infinity,
  })) {
    const alan = satir.split(",");
    if (ad === undefined) {
      [ad, zaman, deger] = ["metric_name", "timestamp", "metric_value"].map(s =>
        alan.indexOf(s)
      );
      continue;
    }
    if (
      alan[ad] !== "okuma_suresi" &&
      alan[ad] !== "hata_orani" &&
      alan[ad] !== "sekme_suresi"
    )
      continue;
    const t = Number(alan[zaman]);
    ilk = Math.min(ilk, t);
    kayitlar.push({ ad: alan[ad], t, d: Number(alan[deger]) });
  }
  return basamakPencereleri(kisiler, basamakSn).map(p => {
    const icinde = kayitlar.filter(
      k => k.t - ilk >= p.bas && k.t - ilk < p.bit
    );
    const okuma = icinde.filter(k => k.ad === "okuma_suresi").map(k => k.d);
    const hatalar = icinde.filter(k => k.ad === "hata_orani");
    const sekme = icinde.filter(k => k.ad === "sekme_suresi").map(k => k.d);
    return {
      kisi: p.kisi,
      okumaP95: yuzdelik(okuma, 95),
      // Ekranın (sekmenin) bütün istekleriyle açılma süresi. API katmanı
      // deneyinde (T3 C) karşılaştırma bu ölçüyle yapılır: orada bir sekme
      // tek paket isteğidir, "okuma" süresi paket süresidir.
      sekmeP95: yuzdelik(sekme, 95),
      hataOrani: hatalar.length
        ? hatalar.reduce((n, k) => n + k.d, 0) / hatalar.length
        : 0,
    };
  });
}

const cikti = ["# T2 yük testi sonuçları", ""];
for (const tur of klasorler(KOK)) {
  const turKlasoru = join(KOK, tur);
  const ayar = oku(join(turKlasoru, "tur.json"));
  const kiyas = oku(join(turKlasoru, "kiyas.json"));
  cikti.push(
    `## Tur ${tur}${ayar ? ` — ${ayar.cekirdek} çekirdek, ${ayar.bellek}` : ""}`,
    ""
  );
  if (ayar) cikti.push("```json", JSON.stringify(ayar, null, 2), "```", "");
  if (kiyas)
    cikti.push(`İşlemci/disk ölçüsü: \`${JSON.stringify(kiyas)}\``, "");
  for (const senaryo of klasorler(turKlasoru)) {
    const klasor = join(turKlasoru, senaryo);
    const satirlar = degerlendir(
      oku(join(klasor, "k6-ozet.json")),
      oku(join(klasor, "sunucu-ozet.json"))
    );
    cikti.push(`### ${senaryo}: ${hukum(satirlar)}`, "", tablo(satirlar), "");
    if (senaryo.includes("merdiven")) {
      // Basamaklar koşunun kendi ayarından (kos.sh ayar.txt), yoksa varsayılan.
      const ayarMetni = existsSync(join(klasor, "ayar.txt"))
        ? readFileSync(join(klasor, "ayar.txt"), "utf8")
        : "";
      const merdiven =
        /MERDIVEN=([\d,]+)/.exec(ayarMetni)?.[1] ??
        process.env.MERDIVEN ??
        "100,300,500,700,1000";
      const basamakDk = Number(/BASAMAK=(\d+)m/.exec(ayarMetni)?.[1] ?? 5);
      const basamaklar = await merdivenBasamaklari(
        klasor,
        merdiven.split(",").map(Number),
        basamakDk * 60
      );
      if (basamaklar) {
        const { sonGecen, ilkKalan } = dirsek(basamaklar);
        cikti.push(
          "| Kişi | Okuma p95 | Ekran p95 | Hata |",
          "| ---- | --------- | --------- | ---- |",
          ...basamaklar.map(
            b =>
              `| ${b.kisi} | ${b.okumaP95 === null ? "—" : `${Math.round(b.okumaP95)} ms`} | ${b.sekmeP95 === null ? "—" : `${Math.round(b.sekmeP95)} ms`} | %${(b.hataOrani * 100).toFixed(2)} |`
          ),
          "",
          `Dirsek: son geçen basamak **${sonGecen ?? "yok"}**, ilk kalan **${ilkKalan ?? "yok"}**.`,
          ""
        );
      }
    }
    const pahali = join(klasor, "pahali-sorgular.csv");
    if (existsSync(pahali)) {
      const ilkUc = readFileSync(pahali, "utf8").trim().split("\n").slice(1, 4);
      if (ilkUc.length)
        cikti.push(
          "En pahalı sorgular (ilk 3):",
          "",
          ...ilkUc.map(s => `- \`${s.slice(0, 200)}\``),
          ""
        );
    }
  }
}
console.log(cikti.join("\n"));
