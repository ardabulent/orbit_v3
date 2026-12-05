#!/usr/bin/env node
/**
 * Hata kaydındaki sıkıştırılmış kod izini okunur hale getirir (A3c-3,
 * 2026-12-05).
 *
 *   pnpm hata:coz <sürüm> [kod-izi.txt]      (kod izi dosyadan ya da stdin'den)
 *
 * <sürüm>: hata kaydındaki "sürüm" (commit'in ilk 7 harfi).
 *
 * NEDEN BÖYLE: canlıdaki kod sıkıştırılmış; kod izi "index-BpbdrdGm.js:1:52341"
 * der. Çözüm anahtarı (source map) canlıya konmaz — konsa kaynak kodumuz
 * herkese açılırdı — ve hiçbir yerde saklanmaz. Bunun yerine o sürüm, canlıyla
 * aynı ayarlarla Linux'ta YENİDEN DERLENİR ve anahtar o an üretilir.
 * 2026-12-05'te ölçüldü: Linux'ta derleme canlıyla birebir aynı dosya adlarını
 * verdi (index-BpbdrdGm.js, index-DQQrN3p4.css). Windows'ta vermedi (satır
 * sonları), bu yüzden derleme Docker'daki Linux kapsayıcısında yapılır.
 *
 * Depolama maliyeti sıfır; veritabanına dokunmaz; yalnız okur.
 *
 * GEREKENLER: Docker, git (sürüm yerelde olmalı: önce `git fetch`).
 * Derlemeye gömülen herkese açık değerler (Supabase adresi ve yayımlanabilir
 * anahtar) canlı sitenin kendi paketinden okunur; sır değildir, her ziyaretçi
 * görür. Site adresi değişirse (Hetzner vb.): ORBIT_SITE=https://… ver.
 *
 * Doğrulama: derlenen dosya adları kod izindekilerle aynı değilse betik bunu
 * söyler ve çözmez — yanlış satır göstermektense hiç göstermemek.
 *
 * Ayrıntı ve taşıma notu: .ai/ALTYAPI.md — "Hata kaydı: neyin nerede".
 */
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  haritayiAc,
  izdekiKonumlar,
  konumuCoz,
} from "./hata-coz/kaynakHaritasi.mjs";

const SITE = (
  process.env.ORBIT_SITE || "https://orbit-v3.ardaabulent71.workers.dev"
).replace(/\/+$/, "");
// Vercel'in derleme ortamıyla aynı ana sürüm (2026-12-05'te bununla birebir).
const NODE_IMAGE = process.env.ORBIT_NODE_IMAGE || "node:22";

function dur(mesaj) {
  console.error(`✗ ${mesaj}`);
  process.exit(1);
}

async function kodIzi(dosya) {
  if (dosya) return readFileSync(dosya, "utf8");
  if (process.stdin.isTTY) {
    console.error(
      "Kod izini yapıştırın, bitince Ctrl+Z ve Enter (Windows) ya da Ctrl+D:"
    );
  }
  const parcalar = [];
  for await (const parca of process.stdin) parcalar.push(parca);
  return Buffer.concat(parcalar).toString("utf8");
}

async function acikDegerler() {
  const sayfa = await (await fetch(`${SITE}/`)).text();
  const paket = sayfa.match(/assets\/index-[\w-]+\.js/)?.[0];
  if (!paket) dur(`${SITE} sayfasında uygulama paketi bulunamadı.`);
  const kod = await (await fetch(`${SITE}/${paket}`)).text();
  const url = kod.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const anahtar =
    kod.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0] ??
    kod.match(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[\w-]+\.[\w-]+/)?.[0];
  if (!url || !anahtar)
    dur(
      "Canlı paketten Supabase adresi ya da yayımlanabilir anahtar okunamadı."
    );
  // Robot doğrulamasının site anahtarı (A4) da pakete gömülü ve herkese açık.
  // Verilmezse paket farklı derlenir, dosya adları tutmaz (2026-12-05'te
  // ölçüldü). Paket anahtarsızsa (demo, yerel) boş kalır.
  const turnstile = kod.match(/0x4[A-Za-z0-9_-]{16,}/)?.[0] ?? "";
  return { url, anahtar, turnstile };
}

function derle(sha, degerler, hedef) {
  return new Promise((resolve, reject) => {
    // Çıktı doğrudan klasöre yazılır (bağlı klasör); Windows'ta Git'in tar'ı
    // yolu bozuyordu.
    const ic = [
      "mkdir -p /app /out && cd /app && tar -x",
      "corepack enable >/dev/null 2>&1",
      "pnpm install --frozen-lockfile --reporter=silent >&2",
      "pnpm exec vite build --sourcemap hidden --outDir /out --emptyOutDir >&2",
      "cp /out/assets/*.js /out/assets/*.map /cikti/",
    ].join(" && ");
    const arsiv = spawn("git", ["archive", sha], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    const kap = spawn(
      "docker",
      [
        "run",
        "-i",
        "--rm",
        "-v",
        `${hedef}:/cikti`,
        "-e",
        // Vercel değişkenleriyle derlenir: Cloudflare paketi aynı commit ve
        // damgayla bayt bayt aynı çıkıyor (C1b, 2026-12-05), dosya adları tutar.
        "VERCEL_ENV=production",
        "-e",
        `VERCEL_GIT_COMMIT_SHA=${sha}`,
        "-e",
        `VITE_SUPABASE_URL=${degerler.url}`,
        "-e",
        `VITE_SUPABASE_ANON_KEY=${degerler.anahtar}`,
        "-e",
        `VITE_TURNSTILE_SITE_KEY=${degerler.turnstile}`,
        NODE_IMAGE,
        "sh",
        "-c",
        ic,
      ],
      { stdio: ["pipe", "ignore", "inherit"] }
    );
    arsiv.stdout.pipe(kap.stdin);
    kap.stdin.on("error", hata => reject(hata));
    let biten = 0;
    const kontrol = ad => kod => {
      if (kod !== 0) reject(new Error(`${ad} ${kod} koduyla bitti`));
      else if (++biten === 2) resolve();
    };
    arsiv.on("close", kontrol("git archive"));
    kap.on("close", kontrol("docker"));
  });
}

async function main() {
  const [surum, dosya] = process.argv.slice(2);
  if (!surum || !/^[0-9a-f]{7,40}$/.test(surum)) {
    dur(
      "Kullanım: pnpm hata:coz <sürüm> [kod-izi.txt]   (sürüm: hata kaydındaki 7 harf)"
    );
  }
  let sha;
  try {
    sha = execFileSync("git", ["rev-parse", `${surum}^{commit}`], {
      encoding: "utf8",
    }).trim();
  } catch (hata) {
    dur(
      `${surum} sürümü yerelde yok; önce 'git fetch origin'. (${hata instanceof Error ? hata.message.split("\n")[0] : hata})`
    );
  }

  const iz = await kodIzi(dosya);
  const konumlar = izdekiKonumlar(iz);
  if (!konumlar.length)
    dur("Kod izinde 'assets/….js:satır:sütun' biçiminde konum yok.");

  const klasor = path.join(tmpdir(), "orbit-hata-coz", sha);
  if (
    !existsSync(klasor) ||
    !readdirSync(klasor).some(ad => ad.endsWith(".map"))
  ) {
    mkdirSync(klasor, { recursive: true });
    console.error(
      `${sha.slice(0, 7)} derleniyor (Linux kapsayıcısı; ilk sefer birkaç dakika)…`
    );
    await derle(sha, await acikDegerler(), klasor);
  } else {
    console.error(`${sha.slice(0, 7)} daha önce derlenmiş: ${klasor}`);
  }

  const haritalar = new Map();
  let eslesmeyen = 0;
  for (const { dosya: ad, satir, sutun } of konumlar) {
    const haritaYolu = path.join(klasor, `${ad}.map`);
    if (!existsSync(haritaYolu)) {
      eslesmeyen += 1;
      console.log(`  ${ad}:${satir}:${sutun}  →  (bu dosya derlemede yok)`);
      continue;
    }
    if (!haritalar.has(ad)) {
      const harita = JSON.parse(readFileSync(haritaYolu, "utf8"));
      haritalar.set(ad, { harita, acik: haritayiAc(harita) });
    }
    const { harita, acik } = haritalar.get(ad);
    const yer = konumuCoz(harita, acik, satir, sutun);
    const kaynak = yer
      ? yer.kaynak.replace(/^(\.\.\/)+/, "").replace(/^app\//, "")
      : null;
    console.log(
      yer
        ? `  ${kaynak}:${yer.satir}:${yer.sutun}${yer.ad ? `  (${yer.ad})` : ""}`
        : `  ${ad}:${satir}:${sutun}  →  (eşleşme yok)`
    );
  }
  if (eslesmeyen) {
    console.error(
      `\n⚠ ${eslesmeyen} konumun dosyası bu derlemede yok: yeniden derleme canlıdakiyle aynı çıkmadı ` +
        "(farklı Node sürümü ya da ortam). ORBIT_NODE_IMAGE ile Vercel'in Node sürümünü verin."
    );
    process.exit(2);
  }
}

await main();
