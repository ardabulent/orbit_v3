#!/usr/bin/env node
/**
 * Yayın notu (C6a, 2026-12-12).
 *
 * `canli` dalına henüz geçmemiş, `main`'de bekleyen işleri "Yayın" PR'ının
 * açıklaması olarak yazar: birleşen PR'lar, yeni göçler (yıkıcı işaretli mi,
 * geri alma notu var mı), değişen sunucu fonksiyonları ve kontrol listesi.
 *
 *   git fetch origin
 *   node scripts/yayin-notu.mjs                 # origin/canli..origin/main
 *   node scripts/yayin-notu.mjs <taban> <uc>    # başka aralık
 *
 * Yalnız okur; dala, PR'a ya da canlıya dokunmaz. Tarif: `ops/yayin.md`.
 */
import { execFileSync } from "node:child_process";

const [taban = "origin/canli", uc = "origin/main"] = process.argv.slice(2);

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function satirlar(metin) {
  return metin ? metin.split("\n").filter(Boolean) : [];
}

// Birleşen PR'lar: `main`'in ilk ebeveyn zincirindeki birleştirme commit'leri.
const prler = satirlar(
  git(
    "log",
    "--first-parent",
    "--merges",
    "--reverse",
    "--format=%s%x1f%b%x1e",
    `${taban}..${uc}`
  ).replace(/\x1e\n?/g, "\n")
)
  .map(satir => {
    const [konu, govde = ""] = satir.split("\x1f");
    const no = konu.match(/#(\d+)/)?.[1];
    const baslik = govde.split("\n")[0].trim() || konu;
    return no ? `- #${no} ${baslik}` : `- ${baslik}`;
  })
  .filter((satir, i, dizi) => dizi.indexOf(satir) === i);

const yeniGocler = satirlar(
  git(
    "diff",
    "--name-only",
    "--diff-filter=A",
    `${taban}...${uc}`,
    "--",
    "supabase/migrations"
  )
).filter(dosya => dosya.endsWith(".sql"));

const gocSatirlari = yeniGocler.map(dosya => {
  const icerik = git("show", `${uc}:${dosya}`);
  const isaretler = [
    /^-- ALLOW-DESTRUCTIVE:/m.test(icerik) ? "⚠️ yıkıcı işaretli" : null,
    /^-- GERİ ALMA:/m.test(icerik)
      ? "geri alma notu var"
      : "geri alma notu yok",
  ].filter(Boolean);
  return `- \`${dosya.split("/").pop()}\` — ${isaretler.join(" · ")}`;
});

const degisenDosyalar = satirlar(
  git("diff", "--name-only", `${taban}...${uc}`)
);
const fonksiyonlar = [
  ...new Set(
    degisenDosyalar
      .filter(dosya => dosya.startsWith("supabase/functions/"))
      .map(dosya => dosya.split("/")[2])
  ),
].sort();
const ayarDegisti = degisenDosyalar.includes("supabase/config.toml");

const bolum = (baslik, liste, bos) =>
  `### ${baslik}\n\n${liste.length ? liste.join("\n") : bos}\n`;

const not = [
  `## Yayın: \`${taban}\` ← \`${uc}\` (${git("rev-parse", "--short", uc)})`,
  "",
  "Bu PR birleşince canlı veritabanı (göçler, sunucu fonksiyonları) ve canlı site güncellenir. Demo bu işleri zaten çalıştırıyor.",
  "",
  bolum("Giden PR'lar", prler, "_Yok._"),
  bolum("Yeni göçler", gocSatirlari, "_Yok._"),
  bolum(
    "Değişen sunucu fonksiyonları",
    fonksiyonlar.map(
      ad => `- \`${ad}\`${ad === "_shared" ? " (hepsinin ortak kodu)" : ""}`
    ),
    "_Yok._"
  ),
  ayarDegisti
    ? "> `supabase/config.toml` değişti: fonksiyon ayarları da bu yayınla canlıya geçer.\n"
    : "",
  "### Birleştirmeden önce",
  "",
  "- [ ] Demoda bu işler açılıp bakıldı (https://demo.orbitk12.com)",
  "- [ ] Bu PR'ın denetimleri yeşil",
  "- [ ] Yıkıcı işaretli göç varsa gerekçesi okundu",
  "",
  "### Birleştirdikten sonra",
  "",
  "- [ ] Yayın Denetimi (`canli`) yeşil: canlı bu sürüme geçti",
  "- [ ] Canlıda kısa tur: giriş, bir öğrenci kaydı, Platform paneli",
  "",
  'Geri alma: `ops/yayin.md` → "Geri alma".',
  "",
].join("\n");

process.stdout.write(not);
