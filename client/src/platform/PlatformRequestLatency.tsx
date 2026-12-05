import { useMemo, useState } from "react";
import {
  PlatformEmptyState,
  PlatformFilterButton,
  PlatformSection,
} from "./PlatformShell";
import { usePlatformRequestLatency } from "./platformQueries";
import {
  DEFAULT_LATENCY_WINDOW_HOURS,
  formatCalls,
  formatLatency,
  LATENCY_WINDOWS,
  latencyTone,
  operationKindLabel,
  type LatencyTone,
} from "./latencyView";

const TONE_COLOR: Record<LatencyTone, string> = {
  iyi: "#6ee7b7",
  orta: "#fcd34d",
  yavas: "#fda4af",
};

/**
 * Kullanıcının beklediği süreler (A3d, 2026-12-05).
 *
 * İşlem başına: kaç kez çağrıldı, tipik bekleme (p50: yarısı bunun altında)
 * ve yavaş uç (p95: yüzde 95'i bunun altında). En yavaştan hızlıya sıralı.
 * Kişi ve kurum tutulmaz; 30 gün saklanır. Yavaş uç 3 saniyeyi geçen ve
 * saatte 20'den çok çağrılan işlem saatlik e-postaya da girer.
 */
export function PlatformRequestLatency() {
  const [windowHours, setWindowHours] = useState<number>(
    DEFAULT_LATENCY_WINDOW_HOURS
  );
  const query = usePlatformRequestLatency(windowHours);
  const rows = useMemo(() => query.data ?? [], [query.data]);

  return (
    <PlatformSection
      title="Hız"
      description="Kullanıcıların sunucudan yanıt beklerken geçirdiği süre, işlem başına. Tipik: isteklerin yarısı bu sürenin altında. Yavaş uç: yüzde 95'i bunun altında. Kişi ve kurum tutulmaz."
    >
      <div className="flex flex-wrap gap-2">
        {LATENCY_WINDOWS.map(option => (
          <PlatformFilterButton
            key={option.hours}
            active={windowHours === option.hours}
            onClick={() => setWindowHours(option.hours)}
          >
            {option.label}
          </PlatformFilterButton>
        ))}
      </div>

      <div className="mt-4">
        {query.isLoading ? (
          <p className="text-[12px] text-slate-400">Yükleniyor…</p>
        ) : query.error ? (
          <p className="text-[12px] text-rose-300">
            Yanıt süreleri yüklenemedi.{" "}
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="font-bold text-sky-300"
            >
              <span className="text-[12px]">Tekrar dene</span>
            </button>
          </p>
        ) : rows.length === 0 ? (
          <PlatformEmptyState
            title="Henüz ölçüm yok"
            description="Oturum açmış kullanıcıların tarayıcısı ölçümleri beş dakikada bir gönderir. Bu sürede kimse kullanmadıysa liste boş kalır."
          />
        ) : (
          <>
            <div className="hidden grid-cols-[1fr_80px_80px_90px] gap-3 px-3 pb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 sm:grid">
              <span>İşlem</span>
              <span className="text-right">Çağrı</span>
              <span className="text-right">Tipik</span>
              <span className="text-right">Yavaş uç</span>
            </div>
            <ol className="space-y-1.5">
              {rows.map(row => (
                <li
                  key={row.operation}
                  className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl bg-white/[.04] px-3 py-2.5 sm:grid sm:grid-cols-[1fr_80px_80px_90px] sm:items-center"
                  style={{
                    borderLeft: `3px solid ${TONE_COLOR[latencyTone(row.p95Ms)]}`,
                  }}
                >
                  <div className="w-full min-w-0 sm:w-auto">
                    <p className="break-all font-mono text-[12px] text-slate-100">
                      {row.operation}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {operationKindLabel(row.operation)}
                    </p>
                  </div>
                  <Metric label="Çağrı" value={formatCalls(row.calls)} />
                  <Metric
                    label="Tipik"
                    value={formatLatency(row.p50Ms, row.calls)}
                  />
                  <Metric
                    label="Yavaş uç"
                    value={formatLatency(row.p95Ms, row.calls)}
                    color={TONE_COLOR[latencyTone(row.p95Ms)]}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </PlatformSection>
  );
}

function Metric({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <p className="whitespace-nowrap text-[12px] text-slate-300 sm:text-right">
      <span className="text-[11px] text-slate-500 sm:hidden">{label}: </span>
      <span className="font-bold" style={color ? { color } : undefined}>
        {value}
      </span>
    </p>
  );
}
