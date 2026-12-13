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

// GitHub yüzlerce istekte bir ara 502/503 dönebiliyor (2026-12-13 kuru
// denemede görüldü). Okuma istekleri artan beklemeyle üç kez daha denenir;
// yazma istekleri (issue açma) tekrar edilmez, çift issue açılmasın.
async function gh(yol, secenek = {}) {
  const okuma = !secenek.method || secenek.method === "GET";
  let yanit;
  for (let deneme = 0; ; deneme++) {
    yanit = await fetch(`https://api.github.com${yol}`, {
      ...secenek,
      headers: {
        authorization: `Bearer ${anahtar}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        ...(secenek.body ? { "content-type": "application/json" } : {}),
      },
    });
    if (!okuma || yanit.status < 500 || deneme === 3) break;
    await new Promise(r => setTimeout(r, 2000 * 2 ** deneme));
  }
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
// GitHub bazı koşuların iş listesini kalıcı olarak 502 ile döndürüyor
// (2026-12-13). Tek koşu bütün karneyi düşürmesin: atlanır ve sayılır.
let okunamayanKosu = 0;
for (const kosu of kosular) {
  let jobs;
  try {
    jobs = await hepsi(
      `/repos/${depo}/actions/runs/${kosu.id}/jobs?filter=all`,
      "jobs"
    );
  } catch (hata) {
    console.error(
      `Koşu ${kosu.id} okunamadı, atlanıyor: ${hata.message.slice(0, 120)}`
    );
    okunamayanKosu++;
    continue;
  }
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

// Yayın: `main`, canlıya giden `canli` dalından kaç commit önde (C6a, ops/yayin.md).
async function yayinDurumu() {
  try {
    const fark = await gh(`/repos/${depo}/compare/canli...main`);
    return {
      ileri: fark.ahead_by,
      enEski: fark.commits?.[0]?.commit?.committer?.date ?? null,
    };
  } catch (hata) {
    console.error(
      `Yayın farkı okunamadı, yayın satırı atlanıyor: ${hata.message}`
    );
    return null;
  }
}

// Kurum sahibinin yapması gereken işler `insan-isi` etiketli issue'larda durur.
const insanIsleri = (
  await gh(`/repos/${depo}/issues?labels=insan-isi&state=open&per_page=100`)
).map(i => ({
  number: i.number,
  title: i.title,
  url: i.html_url,
  created_at: i.created_at,
}));

const ek = { yayin: await yayinDurumu(), insanIsleri, okunamayanKosu };
const olcum = olcumuOku();
const ozet = ozetle(isler, simdi);
const liste = oneriler(ozet, olcum, ek, simdi);
const metin = raporMetni(ozet, liste, olcum, simdi, ek);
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
