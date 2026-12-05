import { useMemo, useState } from "react";
import {
  PlatformEmptyState,
  PlatformFilterButton,
  PlatformSection,
} from "./PlatformShell";
import { PlatformErrorGroupCard } from "./PlatformErrorGroupCard";
import { usePlatformErrorGroups } from "./platformQueries";
import {
  countBySeverity,
  DEFAULT_ERROR_WINDOW_HOURS,
  ERROR_WINDOWS,
  filterBySeverity,
  SEVERITY_FILTERS,
  SEVERITY_LABELS,
  type SeverityFilter,
} from "./errorGroupView";

/**
 * Kullanıcı ekranlarında yakalanan hatalar (2026-10-05, v1.5-06), gruplu
 * (A3c-2, 2026-12-05).
 *
 * Aynı hatanın tekrarları tek kartta; seviye ve gruplama sunucuda, saatlik
 * e-posta özetiyle aynı kuraldan gelir. Kişi yalnız sayıdır; kimin yaşadığı
 * gösterilmez. 30 gün saklanır.
 */
export function PlatformErrorReports() {
  const [windowHours, setWindowHours] = useState<number>(
    DEFAULT_ERROR_WINDOW_HOURS
  );
  const [severity, setSeverity] = useState<SeverityFilter>("tumu");
  const query = usePlatformErrorGroups(windowHours);
  const groups = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => countBySeverity(groups), [groups]);
  const visible = useMemo(
    () => filterBySeverity(groups, severity),
    [groups, severity]
  );
  const windowLabel =
    ERROR_WINDOWS.find(w => w.hours === windowHours)?.label.toLowerCase() ??
    "seçili sürede";

  return (
    <PlatformSection
      title="Hata Kayıtları"
      description="Kullanıcıların ekranında yakalanan hatalar, aynı hata tek kartta. Kişisel veri ayıklanmıştır; kimin yaşadığı tutulmaz, yalnız kaç kişi ve hangi kurum."
    >
      <div className="flex flex-wrap gap-2">
        {ERROR_WINDOWS.map(option => (
          <PlatformFilterButton
            key={option.hours}
            active={windowHours === option.hours}
            onClick={() => setWindowHours(option.hours)}
          >
            {option.label}
          </PlatformFilterButton>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {SEVERITY_FILTERS.map(option => (
          <PlatformFilterButton
            key={option}
            active={severity === option}
            onClick={() => setSeverity(option)}
          >
            {option === "tumu" ? "Tümü" : SEVERITY_LABELS[option]}{" "}
            <span className="text-slate-500">{counts[option]}</span>
          </PlatformFilterButton>
        ))}
      </div>

      <div className="mt-4">
        {query.isLoading ? (
          <p className="text-[12px] text-slate-400">Yükleniyor…</p>
        ) : query.error ? (
          <p className="text-[12px] text-rose-300">
            Hata kayıtları yüklenemedi.{" "}
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="font-bold text-sky-300"
            >
              <span className="text-[12px]">Tekrar dene</span>
            </button>
          </p>
        ) : visible.length === 0 ? (
          <PlatformEmptyState
            title="Hata kaydı yok"
            description={
              groups.length === 0
                ? `${windowLabel.charAt(0).toUpperCase()}${windowLabel.slice(1)} içinde oturum açmış bir kullanıcının ekranında yakalanan hata olmadı.`
                : "Bu seviyede hata yok. Diğer seviyelere bakmak için yukarıdan seçin."
            }
          />
        ) : (
          <ol className="space-y-2">
            {visible.map(group => (
              <PlatformErrorGroupCard
                key={`${group.kind}:${group.fingerprint}`}
                group={group}
              />
            ))}
          </ol>
        )}
      </div>
    </PlatformSection>
  );
}
