// Çalıştırıcı nöbeti (M1). `.github/workflows/runner-nobeti.yml` üç saatte bir koşturur.
//
// Kendi çalıştırıcımızı (`orbit-*` etiketi) bekleyen ve BEKLEME_DAKIKA'dan uzun
// süredir sırada duran bir iş varsa kırmızı biter; GitHub kırmızı biten zamanlanmış
// iş için e-posta atar. Sunucu ya da çalıştırıcı kapalıysa böyle anlaşılır.
// Hiçbir şeyi değiştirmez, yalnız okur.

const depo = process.env.GITHUB_REPOSITORY;
const anahtar = process.env.GITHUB_TOKEN;
export const BEKLEME_DAKIKA = 30;

async function gh(yol) {
  const yanit = await fetch(`https://api.github.com${yol}`, {
    headers: {
      authorization: `Bearer ${anahtar}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
    },
  });
  if (!yanit.ok)
    throw new Error(`GET ${yol}: ${yanit.status} ${await yanit.text()}`);
  return yanit.json();
}

/** Takılı iş listesi: orbit- etiketli, kuyrukta, BEKLEME_DAKIKA'dan eski. */
export function takilanlar(isler, simdi) {
  const sinir = new Date(simdi).getTime() - BEKLEME_DAKIKA * 60000;
  return isler.filter(
    is =>
      is.status === "queued" &&
      (is.labels ?? []).some(e => e.startsWith("orbit-")) &&
      new Date(is.created_at).getTime() < sinir
  );
}

if (process.argv[1]?.endsWith("nobet.mjs")) {
  if (!depo || !anahtar) {
    console.error("GITHUB_REPOSITORY ve GITHUB_TOKEN gerekli.");
    process.exit(1);
  }
  const isler = [];
  for (const durum of ["queued", "in_progress"]) {
    const { workflow_runs } = await gh(
      `/repos/${depo}/actions/runs?status=${durum}&per_page=100`
    );
    for (const kosu of workflow_runs) {
      const { jobs } = await gh(
        `/repos/${depo}/actions/runs/${kosu.id}/jobs?per_page=100`
      );
      isler.push(...jobs.map(is => ({ ...is, workflow: kosu.name })));
    }
  }
  const takili = takilanlar(isler, new Date());
  if (takili.length === 0) {
    console.log("Kendi çalıştırıcımızı bekleyen takılı iş yok.");
  } else {
    for (const is of takili) {
      console.log(
        `::error::${is.workflow} › ${is.name} ${is.labels.join(",")} etiketiyle ${is.created_at}'den beri sırada: ${is.html_url}`
      );
    }
    console.log(
      `${takili.length} iş ${BEKLEME_DAKIKA} dakikadan uzun süredir çalıştırıcı bekliyor. Sunucu ya da çalıştırıcı kapalı olabilir: ops/runner.md — "Sunucu cevap vermiyorsa".`
    );
    process.exit(1);
  }
}
