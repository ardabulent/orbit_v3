import { useState } from "react";
import type { ClientErrorGroup } from "@/errorReporting/errorReportService";
import { PlatformErrorGroupRecords } from "./PlatformErrorGroupRecords";
import {
  formatErrorTime,
  groupCountsLine,
  KIND_LABELS,
  SEVERITY_LABELS,
} from "./errorGroupView";

// Genel stildeki `* { border-color }` kuralı katmanlı Tailwind sınıflarını
// ezer (index.css); seviye rengi bu yüzden satır içi stil.
const SEVERITY_BORDER: Record<ClientErrorGroup["severity"], string> = {
  kritik: "#f43f5e",
  orta: "#fb923c",
  dusuk: "#64748b",
};

const SEVERITY_TEXT: Record<ClientErrorGroup["severity"], string> = {
  kritik: "text-rose-300",
  orta: "text-orange-300",
  dusuk: "text-slate-400",
};

/** Bir hata grubu: seviye, örnek mesaj, sayılar; açılınca tek tek kayıtlar. */
export function PlatformErrorGroupCard({ group }: { group: ClientErrorGroup }) {
  const [open, setOpen] = useState(false);

  return (
    <li
      className="rounded-2xl border border-l-4 border-white/10 bg-white/[.03] px-4 py-3"
      style={{ borderLeftColor: SEVERITY_BORDER[group.severity] }}
    >
      <p className={`text-[11px] font-bold ${SEVERITY_TEXT[group.severity]}`}>
        {SEVERITY_LABELS[group.severity]}
        {group.isNew ? (
          <span className="ml-1.5 rounded-md bg-sky-400/15 px-1.5 py-0.5 text-sky-300">
            YENİ
          </span>
        ) : null}
        <span className="font-normal text-slate-400">
          {" "}
          · {KIND_LABELS[group.kind] ?? group.kind}
        </span>
      </p>
      <p className="mt-1 font-mono text-[13px] font-bold break-words">
        {group.sample}
      </p>
      <p className="mt-1 text-[11px] leading-5 text-slate-400">
        {groupCountsLine(group)} · son: {formatErrorTime(group.lastAt)}
      </p>
      {group.paths.length || group.appVersion ? (
        <p className="text-[11px] leading-5 break-words text-slate-500">
          {group.paths.join(", ")}
          {group.paths.length && group.appVersion ? " · " : ""}
          {group.appVersion ? `sürüm ${group.appVersion}` : ""}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="mt-2 font-bold text-sky-300"
      >
        {/* `button { font: inherit }` (index.css) boyut sınıfını ezer; boyut içteki yazıda. */}
        <span className="text-[11px]">
          {open
            ? "▾ Kayıtları gizle"
            : `▸ Kayıtları göster (${group.occurrences})`}
        </span>
      </button>
      {open ? (
        <PlatformErrorGroupRecords
          group={{ fingerprint: group.fingerprint, kind: group.kind }}
        />
      ) : null}
    </li>
  );
}
