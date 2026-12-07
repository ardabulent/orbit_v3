import { CalendarCheck, CreditCard, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useOverviewTrends } from "@/education/educationQueries";
import {
  trimTrailingEmptyWeeks,
  type OverviewTrends,
} from "@/education/overviewTrendsService";
import { formatCurrency } from "@/education/paymentService";
import { formatTrWeekLabel } from "@/education/trDate";
import type { Section } from "../types";

/**
 * Yönetici Genel Bakış — "Son haftalar" (GH2, 2026-12-07). Üç küçük grafik:
 * haftalık devam oranı, deneme net ortalaması (çizgi; değişim okunur) ve
 * aylık tahsilat (vadesi gelen ile tahsil edilen yan yana çubuk, sıfırdan).
 * Grafik kütüphanesi yok: düz SVG. Her nokta ve çubuğun üstüne gelince
 * değeri yazar; ekran okuyucu için aynı değerler liste olarak da var.
 */

const PANEL =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_16px_rgba(15,23,42,.03)]";

const TR_MONTHS_SHORT = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
];
const monthLabel = (iso: string) =>
  TR_MONTHS_SHORT[Number(iso.slice(5, 7)) - 1] ?? iso.slice(0, 7);
const fmt1 = (n: number) =>
  n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

export function OverviewTrendsPanel({
  onNavigate,
}: {
  onNavigate: (section: Section) => void;
}) {
  const query = useOverviewTrends();
  if (query.isError) return null;
  return (
    <section className="mt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[17px] font-extrabold tracking-[-.03em] text-slate-900">
            Son haftalar
          </h2>
          <p className="mt-1 text-[11px] text-slate-500">
            Devam, deneme netleri ve tahsilat nasıl gidiyor
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {query.isPending || !query.data ? (
          [0, 1, 2].map(i => (
            <div key={i} className={`${PANEL} h-[188px] animate-pulse`} />
          ))
        ) : (
          <TrendCards data={query.data} onNavigate={onNavigate} />
        )}
      </div>
    </section>
  );
}

function TrendCards({
  data,
  onNavigate,
}: {
  data: OverviewTrends;
  onNavigate: (section: Section) => void;
}) {
  const weeks = trimTrailingEmptyWeeks(data.attendance).filter(
    w => w.rate !== null
  );
  const lastWeek = weeks.at(-1);
  const prevWeek = weeks.at(-2);
  const lastExam = data.exams.at(-1);
  const prevExam = data.exams.at(-2);
  // Tahsil oranı kapanmış aylardan: ayın başında "bu ay ₺0" yanıltıcı olur.
  const closed = data.payments.slice(0, -1).filter(p => p.due > 0);
  const months = closed.length > 0 ? closed : data.payments;
  const totalDue = months.reduce((a, p) => a + p.due, 0);
  const totalCollected = months.reduce((a, p) => a + p.collected, 0);
  const collectionRate =
    totalDue > 0 ? Math.min(100, (100 * totalCollected) / totalDue) : null;

  return (
    <>
      <TrendCard
        icon={CalendarCheck}
        title="Haftalık devam"
        value={lastWeek ? `%${fmt1(lastWeek.rate as number)}` : "—"}
        change={
          lastWeek && prevWeek
            ? delta(
                (lastWeek.rate as number) - (prevWeek.rate as number),
                "puan"
              )
            : null
        }
        caption="Son hafta, geçen haftaya göre"
        onOpen={() => onNavigate("Raporlar")}
      >
        <LineChart
          label="Haftalık devam oranı"
          points={weeks.map(w => ({
            x: formatTrWeekLabel(w.weekStart),
            y: w.rate as number,
            title: `${formatTrWeekLabel(w.weekStart)} haftası: %${fmt1(w.rate as number)} (${w.records} yoklama kaydı)`,
          }))}
          floor={0}
          ceiling={100}
        />
      </TrendCard>
      <TrendCard
        icon={TrendingUp}
        title="Deneme net ortalaması"
        value={lastExam ? fmt1(lastExam.averageNet) : "—"}
        change={
          lastExam && prevExam
            ? delta(lastExam.averageNet - prevExam.averageNet, "net")
            : null
        }
        caption={
          lastExam
            ? `${lastExam.name}, öncekine göre`
            : "Henüz deneme sonucu yok"
        }
        onOpen={() => onNavigate("Sınavlar")}
      >
        <LineChart
          label="Deneme net ortalaması"
          points={data.exams.map(e => ({
            x: e.name.replace(/^.*?(\d+)\s*$/, "$1. dnm"),
            y: e.averageNet,
            title: `${e.name}: ${fmt1(e.averageNet)} net ortalama (${e.students} öğrenci)`,
          }))}
        />
      </TrendCard>
      <TrendCard
        icon={CreditCard}
        title="Tahsilat"
        value={collectionRate === null ? "—" : `%${fmt1(collectionRate)}`}
        change={null}
        caption={
          collectionRate === null
            ? "Henüz vadesi gelen taksit yok"
            : `Son ${months.length} ayda vadesi gelenin tahsil edilen payı · ${formatCurrency(totalCollected)}`
        }
        onOpen={() => onNavigate("Kayıt ve Ödemeler")}
      >
        <PaymentBars rows={data.payments} />
      </TrendCard>
    </>
  );
}

function delta(value: number, unit: string) {
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0) return { text: `değişmedi`, tone: "flat" as const };
  return {
    text: `${rounded > 0 ? "+" : "−"}${fmt1(Math.abs(rounded))} ${unit}`,
    tone: rounded > 0 ? ("up" as const) : ("down" as const),
  };
}

function TrendCard({
  icon: Icon,
  title,
  value,
  change,
  caption,
  onOpen,
  children,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  change: { text: string; tone: "up" | "down" | "flat" } | null;
  caption: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <article className={PANEL}>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-2 text-left"
      >
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-[12px] font-bold text-slate-600">{title}</span>
      </button>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <p className="font-display text-[24px] font-extrabold tracking-[-.03em] text-slate-900">
          {value}
        </p>
        {change ? (
          <span
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
              change.tone === "up"
                ? "bg-emerald-50 text-emerald-700"
                : change.tone === "down"
                  ? "bg-rose-50 text-rose-700"
                  : "bg-slate-100 text-slate-600"
            }`}
          >
            {change.text}
          </span>
        ) : null}
      </div>
      <p className="text-[11px] leading-4 text-slate-500">{caption}</p>
      <div className="mt-3">{children}</div>
    </article>
  );
}

const W = 300;
const H = 96;
const PAD_X = 8;
const PAD_TOP = 8;
const PAD_BOTTOM = 18;

function LineChart({
  label,
  points,
  floor,
  ceiling,
}: {
  label: string;
  points: { x: string; y: number; title: string }[];
  floor?: number;
  ceiling?: number;
}) {
  if (points.length === 0) {
    return (
      <p className="grid h-[96px] place-items-center text-[11px] text-slate-400">
        Henüz veri yok
      </p>
    );
  }
  const ys = points.map(p => p.y);
  // Değişim okunsun diye aralık veriye yakın tutulur; çizgi grafikte eksenin
  // sıfırdan başlaması gerekmez. Sınırlar verildiyse dışına taşmaz.
  const span = Math.max(4, Math.max(...ys) - Math.min(...ys));
  const lo = Math.max(floor ?? -Infinity, Math.min(...ys) - span * 0.6);
  const hi = Math.min(ceiling ?? Infinity, Math.max(...ys) + span * 0.6);
  const xAt = (i: number) =>
    points.length === 1
      ? W / 2
      : PAD_X + (i * (W - 2 * PAD_X)) / (points.length - 1);
  const yAt = (v: number) =>
    PAD_TOP + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD_TOP - PAD_BOTTOM);
  const path = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.y).toFixed(1)}`
    )
    .join(" ");
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[96px] w-full overflow-visible"
        role="img"
        aria-label={label}
      >
        <line
          x1={PAD_X}
          x2={W - PAD_X}
          y1={H - PAD_BOTTOM}
          y2={H - PAD_BOTTOM}
          className="stroke-slate-200"
          strokeWidth={1}
        />
        <path
          d={path}
          fill="none"
          className="stroke-blue-600"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <g key={i}>
            <title>{p.title}</title>
            {/* Üstüne gelme alanı noktadan büyük. */}
            <circle cx={xAt(i)} cy={yAt(p.y)} r={12} fill="transparent" />
            <circle
              cx={xAt(i)}
              cy={yAt(p.y)}
              r={4}
              className="fill-blue-600 stroke-white"
              strokeWidth={2}
            />
            {i === 0 || i === points.length - 1 || points.length <= 6 ? (
              <text
                x={xAt(i)}
                y={H - 4}
                textAnchor={
                  i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
                }
                className="fill-slate-400 text-[10px]"
              >
                {p.x}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <ul className="sr-only">
        {points.map((p, i) => (
          <li key={i}>{p.title}</li>
        ))}
      </ul>
    </figure>
  );
}

function PaymentBars({ rows }: { rows: OverviewTrends["payments"] }) {
  const max = Math.max(1, ...rows.flatMap(r => [r.due, r.collected]));
  if (rows.every(r => r.due === 0 && r.collected === 0)) {
    return (
      <p className="grid h-[96px] place-items-center text-[11px] text-slate-400">
        Henüz ödeme planı yok
      </p>
    );
  }
  return (
    <figure>
      <div className="flex h-[78px] items-end gap-1.5" aria-hidden>
        {rows.map(r => (
          <div
            key={r.month}
            className="flex h-full flex-1 items-end justify-center gap-0.5"
            title={`${monthLabel(r.month)}: vadesi gelen ${formatCurrency(r.due)}, tahsil edilen ${formatCurrency(r.collected)}`}
          >
            <div
              className="w-1/2 max-w-3 rounded-t bg-slate-200"
              style={{ height: `${(r.due / max) * 100}%` }}
            />
            <div
              className="w-1/2 max-w-3 rounded-t bg-blue-600"
              style={{ height: `${(r.collected / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5" aria-hidden>
        {rows.map(r => (
          <span
            key={r.month}
            className="flex-1 text-center text-[10px] text-slate-400"
          >
            {monthLabel(r.month)}
          </span>
        ))}
      </div>
      <figcaption className="mt-1.5 flex gap-3 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-slate-200" /> Vadesi gelen
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-blue-600" /> Tahsil edilen
        </span>
      </figcaption>
      <ul className="sr-only">
        {rows.map(r => (
          <li key={r.month}>
            {monthLabel(r.month)}: vadesi gelen {formatCurrency(r.due)}, tahsil
            edilen {formatCurrency(r.collected)}
          </li>
        ))}
      </ul>
    </figure>
  );
}
