import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  HardDrive,
} from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import {
  OverviewForbiddenError,
  STORAGE_LIMIT_BYTES,
  describeRun,
  formatBytes,
  loadDataOverview,
  type DataOverview,
} from "@/education/dataRetentionService";

/**
 * Ayarlar → Veri ve Saklama'nın üst yarısı (D1, 2026-12-13): ne kadar süre
 * saklanıyor, yakında ne silinecek, gece işleri koştu mu, dosya alanı.
 *
 * Kurum süreleri değiştiremez (kurum sahibi kararı: "yalnız görsün"). Bu
 * panel yalnız gösterir; yetki sunucuda (`organization_data_overview`,
 * yalnız kurum geneli yönetici). Şube yöneticisi bu paneli görmez.
 */
export function DataRetentionPanel() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const [overview, setOverview] = useState<DataOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    loadDataOverview(organizationId)
      .then(data => {
        if (!cancelled) setOverview(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof OverviewForbiddenError) {
          setHidden(true);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Saklama bilgisi yüklenemedi."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  if (hidden) return null;

  if (error) {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        {error}
      </p>
    );
  }

  if (!overview) {
    return (
      <div
        aria-busy="true"
        className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-slate-50"
      />
    );
  }

  const purge = describeRun(overview.lastPurge);
  const backup = describeRun(overview.lastBackup);
  const storageShare = Math.min(
    100,
    (overview.storage.bytes / STORAGE_LIMIT_BYTES) * 100
  );

  return (
    <div className="space-y-4">
      {overview.upcoming.length > 0 ? (
        <section
          aria-labelledby="yaklasan-silmeler"
          className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3
                id="yaklasan-silmeler"
                className="text-[13px] font-extrabold text-slate-900"
              >
                Önümüzdeki 35 günde süresi dolacaklar
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Saklamak isterseniz silinmeden önce aşağıdaki dışa aktarmadan
                indirin.
              </p>
            </div>
          </div>
          <ul className="mt-3 space-y-1.5">
            {overview.upcoming.map(item => (
              <li
                key={item.key}
                className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12px] text-slate-700"
              >
                <span className="font-bold">{item.label}</span>
                <span className="tabular-nums text-slate-600">
                  {item.count.toLocaleString("tr-TR")} kayıt · ilk silme{" "}
                  {new Date(item.firstAt).toLocaleDateString("tr-TR", {
                    timeZone: "Europe/Istanbul",
                    day: "numeric",
                    month: "long",
                  })}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-slate-600">
            Denetim kaydı ve yoklama: aşağıda “Denetim kaydı”nı ya da
            “Yoklama”yı seçip indirin; yoklamanın aylık sayıları özette kalır.
            Form yanıtları: Kayıt ve Ödemeler → Formlar → yanıtlar → CSV.
          </p>
        </section>
      ) : null}

      <section
        aria-labelledby="saklama-sureleri"
        className="rounded-2xl border border-slate-200 bg-white p-5"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Clock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3
              id="saklama-sureleri"
              className="text-[13px] font-extrabold text-slate-900"
            >
              Ne kadar süre saklanıyor
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Süreler bütün kurumlarda aynıdır; süresi dolan kayıt her gece
              03:00'te silinir.
            </p>
          </div>
        </div>
        <ul className="mt-4 divide-y divide-slate-100">
          {overview.rules.map(rule => (
            <li
              key={rule.key}
              className="flex items-start justify-between gap-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-slate-800">
                  {rule.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                  {rule.description}
                  {rule.warns ? " Silinmeden önce haber verilir." : ""}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold tabular-nums text-slate-700">
                {rule.kept}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section
          aria-labelledby="gece-isleri"
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <DatabaseBackup className="h-5 w-5" />
            </span>
            <h3
              id="gece-isleri"
              className="text-[13px] font-extrabold text-slate-900"
            >
              Gece işleri
            </h3>
          </div>
          <dl className="mt-3 space-y-2 text-[12px]">
            <RunRow label="Son temizlik" run={purge} />
            <RunRow label="Son yedek" run={backup} />
          </dl>
          <p className="mt-3 text-[11px] leading-4 text-slate-500">
            Yedek şifreli olarak 90 gün saklanır. Bir iş aksarsa ORBIT ekibi
            aynı gün e-postayla haber alır.
          </p>
        </section>

        <section
          aria-labelledby="dosya-alani"
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600">
              <HardDrive className="h-5 w-5" />
            </span>
            <h3
              id="dosya-alani"
              className="text-[13px] font-extrabold text-slate-900"
            >
              Dosya alanı
            </h3>
          </div>
          <p className="mt-3 text-[12px] text-slate-700">
            <span className="font-bold tabular-nums">
              {overview.storage.files.toLocaleString("tr-TR")}
            </span>{" "}
            dosya ·{" "}
            <span className="font-bold tabular-nums">
              {formatBytes(overview.storage.bytes)}
            </span>
          </p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
            role="meter"
            aria-label="Dosya alanının kullanılan kısmı"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(storageShare)}
          >
            <div
              className="h-full rounded-full bg-violet-500"
              style={{ width: `${Math.max(storageShare, 1)}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">
            Ödev ekleri, defter fotoğrafları, sınıf belgeleri ve kaynaklar.
            Dosyalar kurum durdukça saklanır.
          </p>
        </section>
      </div>
    </div>
  );
}

function RunRow({
  label,
  run,
}: {
  label: string;
  run: ReturnType<typeof describeRun>;
}) {
  const bad = run && (!run.ok || run.stale);
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd
        className={`flex items-center gap-1.5 font-bold ${bad ? "text-amber-700" : "text-slate-800"}`}
      >
        {run ? (
          <>
            {bad ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            )}
            {run.text}
            {!run.ok ? " · başarısız" : ""}
          </>
        ) : (
          <span className="font-normal text-slate-400">Henüz kayıt yok</span>
        )}
      </dd>
    </div>
  );
}
