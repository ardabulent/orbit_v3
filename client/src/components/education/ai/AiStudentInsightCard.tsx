import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, RefreshCw, Sparkles } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import {
  loadAiInsightsEnabled,
  loadStudentInsight,
  requestStudentInsight,
  setStudentInsightHidden,
} from "@/education/aiInsightService";
import { educationKeys } from "@/education/queries/educationKeys";
import { AiFeatureCard } from "./AiFeatureCard";

/**
 * Yapay zekâ öğrenci profil analizi (6.6 / YZ1, 2026-12-12).
 *
 * Kurum sahibi: analizi öğrenci ve veli de görür; öğretmen gizleyebilir ve
 * günde bir yenileyebilir. Kim görür, kim yazar, ne kadar harcanır —
 * hepsi sunucuda. Bu kart yalnız gösterir; düğmelerin gizlenmesi deneyimdir.
 *
 * Veritabanısız yerelde ve özelliğin kapalı olduğu demo sitesinde eski
 * önizleme kartı (GH4) çizilir.
 */

const DISCLAIMER =
  "Yapay zekâ tarafından hazırlandı ve hatalı olabilir. Sorunuz varsa öğretmeninize danışın.";

function dateText(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export function AiStudentInsightCard({
  studentId,
  className = "",
}: {
  studentId: string;
  className?: string;
}) {
  if (isDemoMode) return <AiFeatureCard kind="student" className={className} />;
  return <LiveInsightCard studentId={studentId} className={className} />;
}

function LiveInsightCard({
  studentId,
  className,
}: {
  studentId: string;
  className: string;
}) {
  const { identity } = useAuth();
  const membership = identity?.membership ?? null;
  const organizationId = membership?.organizationId ?? "";
  const isStaff =
    membership?.role === "admin" || membership?.role === "teacher";
  const queryClient = useQueryClient();

  const enabled = useQuery({
    queryKey: educationKeys.aiInsightsEnabled(organizationId),
    queryFn: () => loadAiInsightsEnabled(organizationId),
    enabled: organizationId !== "",
    staleTime: 5 * 60 * 1000,
  });
  const insight = useQuery({
    queryKey: educationKeys.studentAiInsight(studentId),
    queryFn: () => loadStudentInsight(studentId),
    enabled: enabled.data === true,
  });
  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: educationKeys.studentAiInsight(studentId),
    });

  const generate = useMutation({
    mutationFn: (refresh: boolean) => requestStudentInsight(studentId, refresh),
    onSuccess: invalidate,
  });
  const hide = useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) =>
      setStudentInsightHidden(id, hidden),
    onSuccess: invalidate,
  });

  // Kurumda kapalıyken: demo sitesinde eski önizleme, gerçek kurumda hiçbir şey
  // (AiFeatureCard kendi kapısıyla karar verir).
  if (enabled.data !== true) {
    return enabled.isPending ? null : (
      <AiFeatureCard kind="student" className={className} />
    );
  }
  if (insight.isPending) return null;

  const titleId = `yz-analiz-${studentId}`;
  const data = insight.data;
  const busy = generate.isPending || hide.isPending;
  const error = insight.error ?? generate.error ?? hide.error;

  return (
    <section
      aria-labelledby={titleId}
      className={`rounded-xl border border-violet-200 bg-white p-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2
          id={titleId}
          className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-800"
        >
          <Sparkles className="h-4 w-4 text-violet-600" aria-hidden />
          Yapay zekâ analizi
          {data?.hidden ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
              Öğrenci ve veliden gizli
            </span>
          ) : null}
        </h2>
        {data && isStaff ? (
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || data.hidden}
              onClick={() => generate.mutate(true)}
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden />
              Yenile
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => hide.mutate({ id: data.id, hidden: !data.hidden })}
            >
              {data.hidden ? (
                <Eye className="mr-1 h-3.5 w-3.5" aria-hidden />
              ) : (
                <EyeOff className="mr-1 h-3.5 w-3.5" aria-hidden />
              )}
              {data.hidden
                ? "Öğrenci ve veliye göster"
                : "Öğrenci ve veliden gizle"}
            </Button>
          </div>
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
          {data.calisilacaklar.length > 0 ? (
            <div>
              <h3 className="text-[12px] font-bold text-amber-700">
                Çalışılacak konular
              </h3>
              <ul className="mt-1 space-y-1">
                {data.calisilacaklar.map(item => (
                  <li key={item.konu}>
                    <span className="font-semibold">{item.konu}:</span>{" "}
                    {item.neden}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div>
            <h3 className="text-[12px] font-bold text-blue-700">
              Bu hafta için plan
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {data.haftalikPlan.map(item => (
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
            Denemeler, konu başarısı, devam ve ödevlerden kısa bir çalışma özeti
            ve haftalık plan hazırlar. Dışarıya ad, numara ya da iletişim
            bilgisi gönderilmez.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => generate.mutate(false)}
          >
            <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
            {generate.isPending ? "Hazırlanıyor…" : "Analizi hazırla"}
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
