import { escapeHtml, type MailContent } from "./mailMessage.ts";

/**
 * Haftalık yavaş sorgu özetinin e-postası (A3e, 2026-12-05) — ağ yok, yalnız
 * metin. `pnpm test` içinde sınanır (`weeklyQueryMail.test.ts`).
 *
 * Veritabanı `internal_weekly_query_report()` ile son fotoğraftan bu yana en
 * çok süre harcayan 10 sorguyu verir. Sorgu metninde değer yoktur
 * (veritabanı onları $1, $2 ile değiştirir) ve 300 karakterde kesilmiştir.
 */

export type WeeklyQuery = {
  query: string;
  role: string;
  calls: number;
  mean_ms: number;
  total_ms: number;
  /** Haftalık toplam sürenin yüzdesi. */
  share: number;
};

export type WeeklyQueryReport = {
  since: string;
  until: string;
  /** İlk koşu: karşılaştırılacak fotoğraf yok, sayaçların başından beri. */
  first: boolean;
  total_ms: number;
  queries: WeeklyQuery[];
};

/** "05.12" — parçalardan kurulur; Node ve Deno ayırıcıyı farklı yazar. */
function gun(iso: string): string {
  const parca = Object.fromEntries(
    new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "2-digit",
      month: "2-digit",
    })
      .formatToParts(new Date(iso))
      .map(p => [p.type, p.value])
  );
  return `${parca.day}.${parca.month}`;
}

/** 1234 → "1,2 sn"; 950 → "950 ms"; 0,4 → "0,4 ms". */
export function sureYaz(ms: number): string {
  if (ms >= 1000) {
    const sn = Math.round(ms / 100) / 10;
    return `${String(sn).replace(".", ",")} sn`;
  }
  return `${String(Math.round(ms * 10) / 10).replace(".", ",")} ms`;
}

function sayiYaz(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function satirlar(q: WeeklyQuery, sira: number): [string, string] {
  return [
    `${sira}. ${q.role} · ${sayiYaz(q.calls)} çağrı · ortalama ${sureYaz(q.mean_ms)} · toplam ${sureYaz(q.total_ms)} (%${String(q.share).replace(".", ",")})`,
    q.query,
  ];
}

export function weeklyQuerySubject(report: WeeklyQueryReport): string {
  return `ORBIT: haftalık sorgu özeti (${gun(report.since)} – ${gun(report.until)})`;
}

export function weeklyQueryMail(
  to: string,
  report: WeeklyQueryReport
): MailContent {
  const aralik = `${gun(report.since)} – ${gun(report.until)}`;
  const giris = report.first
    ? `İlk özet: karşılaştırılacak önceki hafta yok, rakamlar sayaçların başladığı ${gun(report.since)}'den bu yana. Gelecek haftadan itibaren yalnız o haftanın rakamları gelir.`
    : `Veritabanı bu hafta sorgulara toplam ${sureYaz(report.total_ms)} harcadı. En çok süre harcayan ${report.queries.length} sorgu:`;
  const bos = "Bu hafta ölçülen sorgu yok.";
  const son =
    "Sorgu metninde değer yok ($1, $2…). Veritabanı fonksiyonları (rpc) tek sorgu olarak, toplam süresiyle görünür. Ayrıntı: Supabase paneli → Query Performance.";

  const text = [
    `Haftalık sorgu özeti · ${aralik}`,
    "",
    giris,
    "",
    ...(report.queries.length
      ? report.queries.flatMap((q, i) => [...satirlar(q, i + 1), ""])
      : [bos, ""]),
    son,
  ].join("\n");

  const kartlar = report.queries
    .map((q, i) => {
      const [baslik, metin] = satirlar(q, i + 1);
      return (
        `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin:0 0 10px">` +
        `<p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#334155">${escapeHtml(baslik)}</p>` +
        `<p style="margin:0;font-size:12px;line-height:18px;color:#0f172a;font-family:Consolas,Menlo,monospace;word-break:break-word">${escapeHtml(metin)}</p>` +
        `</div>`
      );
    })
    .join("");

  const html =
    `<!doctype html><html lang="tr"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif">` +
    `<div style="max-width:560px;margin:0 auto;padding:24px 16px">` +
    `<p style="margin:0 0 4px;font-size:18px;font-weight:800;color:#0f172a">ORBIT · Haftalık sorgu özeti</p>` +
    `<p style="margin:0 0 12px;font-size:12px;color:#64748b">${escapeHtml(aralik)}</p>` +
    `<p style="margin:0 0 14px;font-size:13px;line-height:19px;color:#334155">${escapeHtml(giris)}</p>` +
    (kartlar ||
      `<p style="margin:0 0 10px;font-size:13px;color:#334155">${escapeHtml(bos)}</p>`) +
    `<p style="margin:16px 0 0;font-size:12px;line-height:18px;color:#94a3b8">${escapeHtml(son)}</p>` +
    `</div></body></html>`;

  return { to, subject: weeklyQuerySubject(report), text, html };
}
