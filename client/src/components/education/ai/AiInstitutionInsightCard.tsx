import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Sparkles } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { loadAiInsightsEnabled } from "@/education/aiInsightService";
import {
  loadInstitutionInsight,
  requestInstitutionInsight,
} from "@/education/aiInstitutionInsightService";
import { educationKeys } from "@/education/queries/educationKeys";
import { AiFeatureCard } from "./AiFeatureCard";

/**
 * Yapay zekâ kurum profil analizi (6.6 / YZ2, 2026-12-13).
 *
 * Kurum sahibi: yalnız yönetici hazırlar ve görür; dışarıya akademik ve devam
 * toplamları gider, ödeme verisi gitmez. Kim görür, ne gider, ne kadar
 * harcanır — hepsi sunucuda. Rolü sınamak burada yalnız deneyimdir.
 *
 * Veritabanısız yerelde ve özelliğin kapalı olduğu demo sitesinde eski
 * önizleme kartı (GH4) çizilir.
 */

const DISCLAIMER =
  "Yapay zekâ tarafından hazırlandı ve hatalı olabilir; karar vermeden önce raporlardaki sayılarla karşılaştırın.";

function dateText(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export function AiInstitutionInsightCard({
  className = "",
}: {
  className?: string;
}) {
  if (isDemoMode) {
    return <AiFeatureCard kind="institution" className={className} />;
  }
  return <LiveInstitutionCard className={className} />;
}

function LiveInstitutionCard({ className }: { className: string }) {
  const { identity } = useAuth();
  const membership = identity?.membership ?? null;
  const organizationId = membership?.organizationId ?? "";
  const isAdmin = membership?.role === "admin";
  const queryClient = useQueryClient();

  const enabled = useQuery({
    queryKey: educationKeys.aiInsightsEnabled(organizationId),
    queryFn: () => loadAiInsightsEnabled(organizationId),
    enabled: isAdmin && organizationId !== "",
    staleTime: 5 * 60 * 1000,
  });
  const insight = useQuery({
    queryKey: educationKeys.institutionAiInsight(organizationId),
    queryFn: () => loadInstitutionInsight(organizationId),
    enabled: enabled.data === true,
  });
  const generate = useMutation({
    mutationFn: (refresh: boolean) =>
      requestInstitutionInsight(organizationId, refresh),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: educationKeys.institutionAiInsight(organizationId),
      }),
  });

  if (!isAdmin) return null;
  // Kurumda kapalıyken: demo sitesinde eski önizleme, gerçek kurumda hiçbir şey
  // (AiFeatureCard kendi kapısıyla karar verir).
  if (enabled.data !== true) {
    return enabled.isPending ? null : (
      <AiFeatureCard kind="institution" className={className} />
    );
  }
  if (insight.isPending) return null;

  const data = insight.data;
  const error = insight.error ?? generate.error;

  return (
    <section
      aria-labelledby="yz-kurum-analizi"
      className={`rounded-xl border border-violet-200 bg-white p-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2
          id="yz-kurum-analizi"
          className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-800"
        >
          <Sparkles className="h-4 w-4 text-violet-600" aria-hidden />
          Yapay zekâ kurum analizi
        </h2>
        {data ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={generate.isPending}
            onClick={() => generate.mutate(true)}
          >
            <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden />
            {generate.isPending ? "Hazırlanıyor…" : "Yenile"}
          </Button>
        ) : null}
      </div>

      {data ? (
        <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-slate-700">
          <p>{data.ozet}</p>
          {data.gucluYanlar.length > 0 ? (
            <div>
              <h3 className="text-[12px] font-bold text-emerald-700">
                Güçlü yanlar
              </h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {data.gucluYanlar.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {data.oncelikler.length > 0 ? (
            <div>
              <h3 className="text-[12px] font-bold text-amber-700">
                Öncelikler
              </h3>
              <ul className="mt-1 space-y-1">
                {data.oncelikler.map(item => (
                  <li key={item.baslik}>
                    <span className="font-semibold">{item.baslik}:</span>{" "}
                    {item.neden}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div>
            <h3 className="text-[12px] font-bold text-blue-700">
              Önümüzdeki dört hafta için öneriler
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {data.oneriler.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
          <p className="text-[11px] text-slate-500">
            {data.placeholder
              ? "Yer tutucu: yapay zekâ henüz bağlanmadı; bu metin kuralla yazıldı. "
              : ""}
            {DISCLAIMER} Hazırlanma: {dateText(data.createdAt)}.
          </p>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-[13px] text-slate-600">
            Son dört haftanın devam, ödev, deneme ve konu sonuçlarından kurumun
            güçlü yanlarını, önceliklerini ve önümüzdeki dört hafta için
            önerileri özetler. Dışarıya öğrenci adı ve ödeme bilgisi
            gönderilmez.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={generate.isPending}
            onClick={() => generate.mutate(false)}
          >
            <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
            {generate.isPending ? "Hazırlanıyor…" : "Kurum analizini hazırla"}
          </Button>
        </div>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-[12px] text-rose-600">
          {error.message}
        </p>
      ) : null}
    </section>
  );
}
