import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { platformKeys } from "./platformQueries";
import {
  loadOrganizationFeatures,
  setOrganizationFeature,
  type OrganizationFeature,
} from "./organizationFeaturesService";

/**
 * Kurum bazında özellik anahtarı (C6b, 2026-12-12). Yeni bir özellik önce
 * pilot kurumda açılır: kod canlıdadır ama özellik burada açılana kadar o
 * kurumda görünmez ve çalışmaz. Kapı sunucudadır
 * (`organization_feature_enabled`); her aç/kapa denetim kaydına düşer.
 */

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  });

export function OrganizationFeaturesSection({
  organizationId,
}: {
  organizationId: string;
}) {
  const queryClient = useQueryClient();
  const key = ["platform", "organizationFeatures", { organizationId }] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadOrganizationFeatures(organizationId),
  });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const toggle = async (feature: OrganizationFeature) => {
    setBusyKey(feature.key);
    setProblem(null);
    try {
      await setOrganizationFeature(
        organizationId,
        feature.key,
        !feature.enabled
      );
      toast.success(
        feature.enabled
          ? `${feature.label} kapatıldı`
          : `${feature.label} açıldı`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: platformKeys.auditEvents() }),
      ]);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "İşlem yapılamadı.");
    } finally {
      setBusyKey(null);
    }
  };

  const features = query.data ?? [];

  return (
    <section>
      <h3 className="text-[10px] font-bold uppercase tracking-[.14em] text-muted-foreground">
        Özellikler
      </h3>
      <div className="mt-2 rounded-xl border border-slate-200 p-3 text-[12px] dark:border-white/10">
        {query.isLoading ? (
          <p className="text-muted-foreground">Yükleniyor…</p>
        ) : query.isError ? (
          <p role="alert" className="text-rose-700 dark:text-rose-300">
            Özellikler okunamadı.
          </p>
        ) : features.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            Şu an kurum bazında açılıp kapatılan bir özellik yok. Yeni bir
            özellik geldiğinde önce burada, seçilen kurumda açılır.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {features.map(feature => (
              <li
                key={feature.key}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {feature.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                    {feature.description}
                  </p>
                  {feature.enabled && feature.enabledAt ? (
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {formatDate(feature.enabledAt)} tarihinden beri açık
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={feature.enabled}
                  aria-label={feature.label}
                  disabled={busyKey !== null}
                  onClick={() => void toggle(feature)}
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
                    feature.enabled
                      ? "bg-blue-600"
                      : "bg-slate-300 dark:bg-white/20"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${
                      feature.enabled ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
        {problem ? (
          <p
            role="alert"
            className="mt-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
          >
            {problem}
          </p>
        ) : null}
      </div>
    </section>
  );
}
