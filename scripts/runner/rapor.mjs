// Haftalık çalıştırıcı karnesi (M1). `.github/workflows/runner-raporu.yml` koşturur.
//
// 1. Son 28 günün iş koşularını GitHub'dan okur (yalnız okuma, GITHUB_TOKEN).
// 2. `kurallar.mjs` ile karne ve öneri çıkarır.
// 3. Sonucu `runner-raporu` etiketli bir issue olarak açar; bir önceki haftanın
//    issue'sunu kapatır. Issue, depo sahibine GitHub e-postasıyla gelir; ayrı bir
//    e-posta anahtarı gerekmez.
//
// Girdi (ortam değişkeni):
//   GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID — Actions verir.
//   OLCUM — sunucu ölçümü (JSON); ölçüm işi koşmadıysa boş.
//   KURU=1 — issue açmaz, metni yalnız ekrana yazar.

import { ozetle, oneriler, raporMetni } from "./kurallar.mjs";

const depo = process.env.GITHUB_REPOSITORY;
const anahtar = process.env.GITHUB_TOKEN;
const buKosu = Number(process.env.GITHUB_RUN_ID ?? 0);
const ETIKET = "runner-raporu";

if (!depo || !anahtar) {
  console.error("GITHUB_REPOSITORY ve GITHUB_TOKEN gerekli.");
  process.exit(1);
}

async function gh(yol, secenek = {}) {
  const yanit = await fetch(`https://api.github.com${yol}`, {
    ...secenek,
    headers: {
      authorization: `Bearer ${anahtar}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...(secenek.body ? { "content-type": "application/json" } : {}),
    },
  });
  if (!yanit.ok) {
    throw new Error(
      `${secenek.method ?? "GET"} ${yol}: ${yanit.status} ${await yanit.text()}`
    );
  }
  return yanit.status === 204 ? null : yanit.json();
}

async function hepsi(yol, alan) {
  const sonuc = [];
  for (let sayfa = 1; ; sayfa++) {
    const ayrac = yol.includes("?") ? "&" : "?";
    const parca = (await gh(`${yol}${ayrac}per_page=100&page=${sayfa}`))[alan];
    sonuc.push(...parca);
    if (parca.length < 100) return sonuc;
  }
}

function olcumuOku() {
  const ham = (process.env.OLCUM ?? "").trim();
  if (!ham) return null;
  try {
    return JSON.parse(ham);
  } catch (hata) {
    console.error(`OLCUM okunamadı, ölçümsüz devam: ${hata.message}`);
    return null;
  }
}

const simdi = new Date();
const baslangic = new Date(simdi.getTime() - 28 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

const kosular = (
  await hepsi(
    `/repos/${depo}/actions/runs?created=>=${baslangic}`,
    "workflow_runs"
  )
).filter(k => k.id !== buKosu && k.status === "completed");

const isler = [];
for (const kosu of kosular) {
  const jobs = await hepsi(
    `/repos/${depo}/actions/runs/${kosu.id}/jobs?filter=all`,
    "jobs"
  );
  for (const is of jobs) {
    isler.push({
      workflow: kosu.name,
      name: is.name,
      labels: is.labels,
      created_at: is.created_at,
      started_at: is.started_at,
      completed_at: is.completed_at,
      conclusion: is.conclusion,
      steps: (is.steps ?? []).map(a => ({
        name: a.name,
        conclusion: a.conclusion,
      })),
      html_url: is.html_url,
    });
  }
}

const olcum = olcumuOku();
const ozet = ozetle(isler, simdi);
const liste = oneriler(ozet, olcum);
const metin = raporMetni(ozet, liste, olcum, simdi);
const uyariSayisi = liste.filter(o => o.durum === "uyari").length;
const baslik = `Çalıştırıcı karnesi ${simdi.toISOString().slice(0, 10)} — ${
  uyariSayisi === 0 ? "temiz" : `${uyariSayisi} öneri`
}`;

console.log(`${baslik}\n\n${metin}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `# ${baslik}\n\n${metin}\n`);
}
if (process.env.KURU === "1") process.exit(0);

const eskiler = await gh(
  `/repos/${depo}/issues?labels=${ETIKET}&state=open&per_page=20`
);
const yeni = await gh(`/repos/${depo}/issues`, {
  method: "POST",
  body: JSON.stringify({ title: baslik, body: metin, labels: [ETIKET] }),
});
for (const eski of eskiler) {
  await gh(`/repos/${depo}/issues/${eski.number}`, {
    method: "PATCH",
    body: JSON.stringify({ state: "closed", state_reason: "completed" }),
  });
}
console.log(`Issue açıldı: ${yeni.html_url}`);
