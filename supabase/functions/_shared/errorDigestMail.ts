import { escapeHtml, type MailContent } from "./mailMessage.ts";

/**
 * Saatlik hata özetinin e-postası (A3c, 2026-12-05) — ağ yok, yalnız metin.
 * A3d: yavaşlayan işlemler de ("Yavaşlayanlar" bölümü).
 * D1 (2026-12-13): sistem sağlığı da (gece işi, yedek, depo); en üstte.
 *
 * `hata-ozeti` sunucu fonksiyonu veritabanından gruplu özeti alır, bu modül
 * onu okunur bir e-postaya çevirir. Deno'ya bağlı olmadığı için `pnpm test`
 * içinde sınanır (`supabase/tests/deployment/errorDigestMail.test.ts`).
 *
 * Kişisel veri yok: veritabanı kişi kimliği döndürmez; mesajlar kayıt
 * sırasında ayıklanmıştır (e-posta, uzun sayılar). Burada yalnız sayılar,
 * kurum adları, sayfa yolları ve sürüm var.
 */

export type DigestSeverity = "kritik" | "orta" | "dusuk";

export type DigestGroup = {
  fingerprint: string;
  kind: string;
  sample: string;
  occurrences: number;
  people: number;
  paths: string[];
  organizations: string[];
  app_version: string | null;
  severity: DigestSeverity;
  is_new: boolean;
};

/** A3d: tamamlanmış saatlerde 20+ çağrı ve p95 > 3 sn. */
export type DigestSlowOperation = {
  operation: string;
  calls: number;
  p50_ms: number | null;
  /** null = 8 sn'nin üstü. */
  p95_ms: number | null;
  /** 3 sn ve üstü süren çağrı sayısı. */
  slow_calls: number;
};

export type Digest = {
  since: string;
  until: string;
  groups: DigestGroup[];
  slow: DigestSlowOperation[];
  /**
   * D1: gece işi başarısız, temizlik ya da yedek 26 saattir yok, depo veya
   * veritabanı %80'i geçti. Aynı sorun günde en çok bir kez gelir.
   */
  health: string[];
};

const SEVIYE: Record<DigestSeverity, { etiket: string; renk: string }> = {
  kritik: { etiket: "🔴 Kritik", renk: "#b91c1c" },
  orta: { etiket: "🟠 Orta", renk: "#c2410c" },
  dusuk: { etiket: "⚪ Düşük", renk: "#64748b" },
};

const TUR: Record<string, string> = {
  render: "sayfa çöktü",
  error: "hata",
  unhandledrejection: "yakalanmamış hata",
  server: "sunucu hatası",
};

/** E-postada en fazla bu kadar grup; kalanı tek satırla söylenir. */
export const EN_FAZLA_GRUP = 15;

/** "05.12 11:23" — parçalardan kurulur; Node ve Deno ayırıcıyı farklı yazar. */
function saat(iso: string): string {
  const parca = Object.fromEntries(
    new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map(p => [p.type, p.value])
  );
  return `${parca.day}.${parca.month} ${parca.hour}:${parca.minute}`;
}

export function digestSubject(digest: Digest): string {
  const kritik = digest.groups.filter(g => g.severity === "kritik").length;
  const yeni = digest.groups.filter(g => g.is_new).length;
  const ekler = [
    kritik > 0 ? `${kritik} kritik` : null,
    yeni > 0 ? `${yeni} yeni` : null,
  ].filter(Boolean);
  const parcalar = [
    digest.health.length > 0 ? `${digest.health.length} sistem uyarısı` : null,
    digest.groups.length > 0
      ? `${digest.groups.length} hata grubu${ekler.length ? ` (${ekler.join(", ")})` : ""}`
      : null,
    digest.slow.length > 0 ? `${digest.slow.length} yavaşlayan işlem` : null,
  ].filter(Boolean);
  return `ORBIT: ${parcalar.join(" · ")}`;
}

/** "0,5 sn", "3 sn"; null = "8 sn+". */
export function sureEtiketi(ms: number | null): string {
  if (ms === null) return "8 sn+";
  return `${String(ms / 1000).replace(".", ",")} sn`;
}

function yavasSatiri(y: DigestSlowOperation): string {
  const uc = y.p95_ms === null ? "8 sn+" : `≤${sureEtiketi(y.p95_ms)}`;
  return `${y.operation} · ${y.calls} çağrı · tipik ≤${sureEtiketi(y.p50_ms)} · yavaş uç ${uc} · ${y.slow_calls} çağrı 3 sn'yi aştı`;
}

function grupSatirlari(g: DigestGroup): string[] {
  const baslik = `${SEVIYE[g.severity].etiket}${g.is_new ? " · YENİ" : ""} · ${TUR[g.kind] ?? g.kind}`;
  const sayi = `${g.occurrences} kez · ${g.people} kişi${g.organizations.length ? ` · ${g.organizations.join(", ")}` : ""}`;
  const yer = [
    g.paths.length ? `Sayfa: ${g.paths.join(", ")}` : null,
    g.app_version ? `Sürüm: ${g.app_version}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return [baslik, g.sample, sayi, ...(yer ? [yer] : [])];
}

export function digestMail(to: string, digest: Digest): MailContent {
  const gosterilen = digest.groups.slice(0, EN_FAZLA_GRUP);
  const kalan = digest.groups.length - gosterilen.length;
  const aralik = `${saat(digest.since)} – ${saat(digest.until)} (Türkiye saati)`;
  const kalanCumle =
    kalan > 0
      ? `…ve ${kalan} grup daha. Tamamı platform panelinde, Hata Kayıtları'nda.`
      : null;
  const son = "Ayrıntı: platform paneli → Hata Kayıtları ve Hız.";
  const yavaslar = digest.slow.slice(0, EN_FAZLA_GRUP).map(yavasSatiri);

  const text = [
    `Hata özeti · ${aralik}`,
    "",
    ...(digest.health.length
      ? ["Sistem sağlığı:", ...digest.health.map(s => `- ${s}`), ""]
      : []),
    ...gosterilen.flatMap(g => [...grupSatirlari(g), ""]),
    ...(kalanCumle ? [kalanCumle, ""] : []),
    ...(yavaslar.length
      ? ["Yavaşlayanlar (p95 > 3 sn):", ...yavaslar, ""]
      : []),
    son,
  ].join("\n");

  const kartlar = gosterilen
    .map(g => {
      const [baslik, ornek, ...diger] = grupSatirlari(g);
      return (
        `<div style="border:1px solid #e2e8f0;border-left:4px solid ${SEVIYE[g.severity].renk};border-radius:8px;padding:10px 12px;margin:0 0 10px">` +
        `<p style="margin:0 0 4px;font-size:12px;font-weight:700;color:${SEVIYE[g.severity].renk}">${escapeHtml(baslik)}</p>` +
        `<p style="margin:0 0 6px;font-size:14px;line-height:20px;color:#0f172a;font-family:Consolas,Menlo,monospace;word-break:break-word">${escapeHtml(ornek)}</p>` +
        diger
          .map(
            satir =>
              `<p style="margin:0;font-size:12px;line-height:18px;color:#475569">${escapeHtml(satir)}</p>`
          )
          .join("") +
        `</div>`
      );
    })
    .join("");

  const html =
    `<!doctype html><html lang="tr"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif">` +
    `<div style="max-width:560px;margin:0 auto;padding:24px 16px">` +
    `<p style="margin:0 0 4px;font-size:18px;font-weight:800;color:#0f172a">ORBIT · Hata özeti</p>` +
    `<p style="margin:0 0 16px;font-size:12px;color:#64748b">${escapeHtml(aralik)}</p>` +
    (digest.health.length
      ? `<div style="border:1px solid #fecaca;border-left:4px solid #b91c1c;border-radius:8px;padding:10px 12px;margin:0 0 14px;background:#fef2f2">` +
        `<p style="margin:0 0 6px;font-size:14px;font-weight:800;color:#b91c1c">⚠️ Sistem sağlığı</p>` +
        digest.health
          .map(
            s =>
              `<p style="margin:0 0 4px;font-size:13px;line-height:19px;color:#334155">${escapeHtml(s)}</p>`
          )
          .join("") +
        `</div>`
      : "") +
    kartlar +
    (kalanCumle
      ? `<p style="margin:0 0 10px;font-size:13px;color:#334155">${escapeHtml(kalanCumle)}</p>`
      : "") +
    (yavaslar.length
      ? `<p style="margin:16px 0 6px;font-size:14px;font-weight:800;color:#0f172a">🐢 Yavaşlayanlar (p95 &gt; 3 sn)</p>` +
        yavaslar
          .map(
            satir =>
              `<p style="margin:0 0 6px;font-size:13px;line-height:19px;color:#334155;font-family:Consolas,Menlo,monospace;word-break:break-word">${escapeHtml(satir)}</p>`
          )
          .join("")
      : "") +
    `<p style="margin:16px 0 0;font-size:12px;color:#94a3b8">${escapeHtml(son)}</p>` +
    `</div></body></html>`;

  return { to, subject: digestSubject(digest), text, html };
}

/** Parolayı karşılaştırırken süre, ilk farklı harfin yerini ele vermez. */
export function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let fark = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) fark |= (a[i] ?? 0) ^ b[i];
  return fark === 0;
}
