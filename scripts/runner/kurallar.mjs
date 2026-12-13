// Kendi çalıştırıcılarımızın (runner, M1) haftalık karnesi: kurallar.
//
// Bu dosya yalnız hesap yapar; GitHub'a ya da sunucuya dokunmaz. Veriyi
// `rapor.mjs` toplar, buraya verir, çıkan metni issue olarak açar. Eşikler
// ve gerekçeleri `ops/runner.md`'de; burada değişen eşik orada da değişir
// (`supabase/tests/deployment/runnerRaporu.test.ts` ikisini karşılaştırır).
//
// Rapor hiçbir şeyi kendiliğinden değiştirmez: yalnız ölçer ve öneri yazar.

export const ESIKLER = {
  /** Ortamdan (kurulum adımlarından) düşen iş oranı, yüzde. */
  ortamHatasiYuzde: 5,
  /** Bir işin çalıştırıcı bulana kadar beklediği süre (90. yüzdelik), dakika. */
  kuyrukDakika: 5,
  /** Sunucu diski doluluk, yüzde. */
  diskYuzde: 70,
  /** Bir işin haftalık ortanca süresinin 4 hafta önceki haftaya oranı. */
  yavaslamaOrani: 1.3,
  /** Yavaşlamanın üst üste kaç hafta sürmesi gerekir. */
  yavaslamaHafta: 3,
  /** GitHub'ın makinelerinde aylık tahmini dakika (ücretsiz pay 2000). */
  githubAylikDakika: 1500,
  /** `main`'de olup canlıya çıkmamış en eski değişikliğin yaşı, gün. */
  yayinGun: 7,
  /** Açık insan işi issue'sunun "unutuldu" sayıldığı yaş, gün. */
  insanIsiGun: 14,
};

const GUN = 24 * 60 * 60 * 1000;

/** İş kendi çalıştırıcımızda mı koştu (etiketi `orbit-` ile başlıyor). */
export function kendiCalistiricida(is) {
  return (is.labels ?? []).some(e => e.startsWith("orbit-"));
}

// Kurulum adımı: düşerse sorun kodda değil, makinede ya da ağdadır.
const KURULUM_ADIMI =
  /^(Set up job|Run actions\/checkout|Run actions\/setup-node|Post |Complete job)|kurulum|setup|başlat|temizle|indir/i;

/** İş kurulum adımında mı düştü (ortam sorunu), yoksa testte mi (kod sorunu). */
export function ortamHatasiMi(is) {
  if (is.conclusion !== "failure") return false;
  const dusen = (is.steps ?? []).find(a => a.conclusion === "failure");
  // Hiç adım yoksa iş makineye ulaşamadan düşmüştür: ortam.
  if (!dusen) return true;
  return KURULUM_ADIMI.test(dusen.name);
}

function dakika(a, b) {
  if (!a || !b) return null;
  return (new Date(b).getTime() - new Date(a).getTime()) / 60000;
}

function yuzdelik(sayilar, oran) {
  if (sayilar.length === 0) return null;
  const s = [...sayilar].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(oran * s.length))];
}

export function ortanca(sayilar) {
  if (sayilar.length === 0) return null;
  const s = [...sayilar].sort((x, y) => x - y);
  const o = Math.floor(s.length / 2);
  return s.length % 2 ? s[o] : (s[o - 1] + s[o]) / 2;
}

/**
 * Son 28 günün işlerinden haftalık karne.
 * `hafta` 0 = son 7 gün, 3 = 22–28 gün önce.
 */
export function ozetle(isler, simdi) {
  const t = new Date(simdi).getTime();
  const haftasi = is =>
    Math.floor((t - new Date(is.created_at).getTime()) / (7 * GUN));
  const buHafta = isler.filter(is => haftasi(is) === 0);
  const kendi = buHafta.filter(kendiCalistiricida);
  const biten = kendi.filter(is =>
    ["success", "failure"].includes(is.conclusion)
  );

  // Çalıştırıcı etiketine göre kuyruk bekleme.
  const kuyruk = {};
  for (const is of kendi) {
    const etiket = is.labels.find(e => e.startsWith("orbit-"));
    const d = dakika(is.created_at, is.started_at);
    if (d === null) continue;
    (kuyruk[etiket] ??= []).push(d);
  }
  const kuyrukP90 = Object.fromEntries(
    Object.entries(kuyruk).map(([e, l]) => [e, yuzdelik(l, 0.9)])
  );

  // İş adına göre haftalık ortanca süre (yalnız başarılı koşular).
  const sureler = {};
  for (const is of isler.filter(kendiCalistiricida)) {
    if (is.conclusion !== "success") continue;
    const h = haftasi(is);
    if (h < 0 || h > 3) continue;
    const ad = `${is.workflow} › ${is.name}`;
    (sureler[ad] ??= [[], [], [], []])[h].push(
      dakika(is.started_at, is.completed_at)
    );
  }
  const haftalikSure = Object.fromEntries(
    Object.entries(sureler).map(([ad, h]) => [ad, h.map(ortanca)])
  );

  // GitHub'ın makinelerinde harcanan dakika: GitHub işi dakikaya yukarı yuvarlar.
  const githubDakika = buHafta
    .filter(is => !kendiCalistiricida(is))
    .reduce(
      (top, is) => top + Math.ceil(dakika(is.started_at, is.completed_at) ?? 0),
      0
    );

  return {
    toplam: kendi.length,
    basarili: biten.filter(is => is.conclusion === "success").length,
    kodHatasi: biten.filter(
      is => is.conclusion === "failure" && !ortamHatasiMi(is)
    ).length,
    ortamHatasi: biten.filter(ortamHatasiMi).map(is => ({
      is: `${is.workflow} › ${is.name}`,
      adim:
        (is.steps ?? []).find(a => a.conclusion === "failure")?.name ??
        "(makineye ulaşamadı)",
      adres: is.html_url,
    })),
    kuyrukP90,
    haftalikSure,
    githubAylikTahmin: Math.round((githubDakika * 30) / 7),
  };
}

/**
 * Kurallar. `olcum` sunucudan gelen anlık ölçüm; alınamadıysa null.
 * `ek` GitHub'dan okunan iş durumu (2026-12-13):
 *   yayin: { ileri: number, enEski: ISO tarih | null } — `main`, `canli`'dan kaç commit önde
 *   insanIsleri: [{ number, title, url, created_at }] — açık `insan-isi` issue'ları
 * Her öneri: { kural, durum: "uyari" | "bilgi", metin }.
 */
export function oneriler(ozet, olcum, ek = {}, simdi = new Date()) {
  const c = [];
  const bitenSayi = ozet.basarili + ozet.kodHatasi + ozet.ortamHatasi.length;
  const ortamYuzde =
    bitenSayi === 0 ? 0 : (100 * ozet.ortamHatasi.length) / bitenSayi;
  if (ortamYuzde > ESIKLER.ortamHatasiYuzde) {
    const adimlar = [...new Set(ozet.ortamHatasi.map(h => h.adim))];
    c.push({
      kural: "ortam",
      durum: "uyari",
      metin: `Biten işlerin yüzde ${ortamYuzde.toFixed(1)} kadarı kodda değil kurulum adımında düştü (eşik %${ESIKLER.ortamHatasiYuzde}). Düşen adımlar: ${adimlar.join(", ")}. Sunucudaki araçlara (Node, Docker, ağ) bakılmalı; düzelmezse geçici olarak ORBIT_CALISTIRICI=github.`,
    });
  }

  for (const [etiket, p90] of Object.entries(ozet.kuyrukP90)) {
    if (p90 !== null && p90 > ESIKLER.kuyrukDakika) {
      c.push({
        kural: "kuyruk",
        durum: "uyari",
        metin:
          etiket === "orbit-supabase"
            ? `\`${etiket}\` işleri çalıştırıcı beklerken ${p90.toFixed(1)} dk bekledi (90. yüzdelik, eşik ${ESIKLER.kuyrukDakika} dk). Bu etikete ikinci çalıştırıcı eklenemez (iki yerel Supabase aynı kapıları kullanır); bekleme sürerse yerel Supabase kapılarını çalıştırıcıya göre ayırmak gerekir (ops/runner.md — "Çalıştırıcı eklemek").`
            : `\`${etiket}\` işleri çalıştırıcı beklerken ${p90.toFixed(1)} dk bekledi (90. yüzdelik, eşik ${ESIKLER.kuyrukDakika} dk). Bu etikete bir çalıştırıcı daha eklenebilir (ops/runner.md — "Çalıştırıcı eklemek").`,
      });
    }
  }

  if (olcum === null) {
    c.push({
      kural: "olcum",
      durum: "uyari",
      metin:
        'Sunucudan ölçüm alınamadı: `orbit-genel` çalıştırıcısı ölçüm işini almadı. Sunucu ya da çalıştırıcı kapalı olabilir (ops/runner.md — "Sunucu cevap vermiyorsa").',
    });
  } else if (olcum.diskYuzde > ESIKLER.diskYuzde) {
    c.push({
      kural: "disk",
      durum: "uyari",
      metin: `Sunucu diski %${olcum.diskYuzde} dolu (eşik %${ESIKLER.diskYuzde}). Haftalık temizlik yetmiyor; büyük klasörlere bakılmalı (ops/runner.md — "Disk dolarsa").`,
    });
  }

  for (const [ad, h] of Object.entries(ozet.haftalikSure)) {
    const taban = h[3];
    if (taban === null) continue;
    const yavas = h
      .slice(0, ESIKLER.yavaslamaHafta)
      .every(s => s !== null && s >= taban * ESIKLER.yavaslamaOrani);
    if (yavas) {
      c.push({
        kural: "yavaslama",
        durum: "uyari",
        metin: `${ad} üç haftadır yavaş: ortanca ${h[0].toFixed(1)} dk, dört hafta önce ${taban.toFixed(1)} dk (eşik ×${ESIKLER.yavaslamaOrani}). Önbellek bozulmuş ya da test sayısı artmış olabilir.`,
      });
    }
  }

  if (olcum?.yenidenBaslatma) {
    c.push({
      kural: "yeniden-baslatma",
      durum: "uyari",
      metin: `Sunucu yeniden başlatma bekliyor: kendiliğinden kurulan bir güncelleme (çoğunlukla çekirdek) ancak yeniden başlatınca devreye girer${olcum.yenidenBaslatmaPaketleri ? ` (${olcum.yenidenBaslatmaPaketleri})` : ""}. İşler boşken ve ikinci kullanıcıya haber verip \`reboot\` (ops/runner.md — "Yeniden başlatma").`,
    });
  }

  const gun = t => (new Date(simdi).getTime() - new Date(t).getTime()) / GUN;
  if (ek.yayin && ek.yayin.ileri > 0 && ek.yayin.enEski) {
    const yas = gun(ek.yayin.enEski);
    if (yas > ESIKLER.yayinGun) {
      c.push({
        kural: "yayin",
        durum: "uyari",
        metin: `\`main\` canlıdan ${ek.yayin.ileri} commit önde; en eskisi ${Math.floor(yas)} gündür bekliyor (eşik ${ESIKLER.yayinGun} gün). Demo bunları gösteriyor, kurumlar görmüyor. Yayın PR'ı açılabilir (ops/yayin.md).`,
      });
    }
  }

  const unutulan = (ek.insanIsleri ?? []).filter(
    i => gun(i.created_at) > ESIKLER.insanIsiGun
  );
  if (unutulan.length > 0) {
    c.push({
      kural: "insan-isi",
      durum: "uyari",
      metin: `${unutulan.length} insan işi ${ESIKLER.insanIsiGun} günden uzun süredir açık: ${unutulan.map(i => `#${i.number}`).join(", ")}. Yapıldıysa issue kapatılır; vazgeçildiyse not düşülüp kapatılır.`,
    });
  }

  if (ozet.githubAylikTahmin > ESIKLER.githubAylikDakika) {
    c.push({
      kural: "github",
      durum: "uyari",
      metin: `GitHub'ın makinelerinde bu hızla ayda ~${ozet.githubAylikTahmin} dk harcanır (ücretsiz pay 2000, eşik ${ESIKLER.githubAylikDakika}). Hangi işin GitHub'a döndüğüne bakılmalı.`,
    });
  }

  if (c.length === 0) {
    c.push({
      kural: "temiz",
      durum: "bilgi",
      metin: "Bütün eşiklerin altında; yapılacak bir şey yok.",
    });
  }
  return c;
}

function sayi(n, basamak = 1) {
  return n === null || n === undefined ? "—" : n.toFixed(basamak);
}

/** Issue gövdesi (Markdown). */
export function raporMetni(ozet, liste, olcum, simdi, ek = {}) {
  const tarih = new Date(simdi).toISOString().slice(0, 10);
  const satirlar = [];
  satirlar.push(
    `Dönem: ${tarih} öncesindeki 7 gün. Eşikler ve ne yapılacağı: \`ops/runner.md\`.`
  );
  satirlar.push("");
  satirlar.push("## Öneriler");
  for (const o of liste) {
    satirlar.push(`- ${o.durum === "uyari" ? "⚠️" : "✅"} ${o.metin}`);
  }
  satirlar.push("");
  satirlar.push("## Kendi çalıştırıcılarımız");
  satirlar.push(
    `- İş: ${ozet.toplam} · başarılı ${ozet.basarili} · kod/test hatası ${ozet.kodHatasi} · ortam hatası ${ozet.ortamHatasi.length}`
  );
  for (const [e, p] of Object.entries(ozet.kuyrukP90)) {
    satirlar.push(`- \`${e}\` kuyruk bekleme (90. yüzdelik): ${sayi(p)} dk`);
  }
  satirlar.push(
    `- GitHub'ın makineleri, aylık tahmin: ~${ozet.githubAylikTahmin} dk / 2000`
  );
  if (ek.okunamayanKosu > 0) {
    satirlar.push(
      `- ${ek.okunamayanKosu} koşunun işleri GitHub'dan okunamadı (sunucu hatası); sayılar biraz eksik olabilir.`
    );
  }
  if (ozet.ortamHatasi.length > 0) {
    satirlar.push("");
    satirlar.push("### Ortamdan düşen işler");
    for (const h of ozet.ortamHatasi) {
      satirlar.push(`- [${h.is}](${h.adres}) — adım: ${h.adim}`);
    }
  }
  satirlar.push("");
  satirlar.push("## İş süreleri (ortanca dk; bu hafta → 3 hafta önce)");
  satirlar.push("| İş | Bu hafta | 1 | 2 | 3 |");
  satirlar.push("| --- | --- | --- | --- | --- |");
  for (const [ad, h] of Object.entries(ozet.haftalikSure).sort()) {
    satirlar.push(`| ${ad} | ${h.map(s => sayi(s)).join(" | ")} |`);
  }
  satirlar.push("");
  satirlar.push("## Sunucu");
  if (olcum === null) {
    satirlar.push("- Ölçüm alınamadı.");
  } else {
    satirlar.push(
      `- Disk: %${olcum.diskYuzde} dolu (${olcum.diskKullanilan} / ${olcum.diskToplam})`
    );
    satirlar.push(
      `- Bellek: ${olcum.bellekKullanilan} / ${olcum.bellekToplam}`
    );
    satirlar.push(
      `- Yük (15 dk ortalama): ${olcum.yuk15} · çekirdek: ${olcum.cekirdek}`
    );
    satirlar.push(`- Docker: ${olcum.docker}`);
    satirlar.push(
      `- Yeniden başlatma bekliyor mu: ${olcum.yenidenBaslatma ? "evet" : "hayır"}`
    );
  }
  if (ek.yayin) {
    satirlar.push("");
    satirlar.push("## Yayın");
    satirlar.push(
      ek.yayin.ileri === 0
        ? "- `main` ile canlı aynı; bekleyen değişiklik yok."
        : `- \`main\` canlıdan ${ek.yayin.ileri} commit önde; en eskisi ${new Date(ek.yayin.enEski).toISOString().slice(0, 10)}.`
    );
  }
  if (ek.insanIsleri) {
    satirlar.push("");
    satirlar.push("## Bekleyen insan işleri");
    if (ek.insanIsleri.length === 0) {
      satirlar.push("- Yok.");
    }
    for (const i of ek.insanIsleri) {
      satirlar.push(
        `- [#${i.number} ${i.title}](${i.url}) — açılış ${new Date(i.created_at).toISOString().slice(0, 10)}`
      );
    }
  }
  satirlar.push("");
  satirlar.push(
    "_Bu rapor hiçbir şeyi değiştirmez. Öneriyi uygulamak insan işidir; ajan bir sonraki oturumda özetler._"
  );
  return satirlar.join("\n");
}
