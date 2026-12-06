import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { isDemoSite } from "@/auth/runtime";
import {
  firstLoginCodeKey,
  loadFirstLoginCode,
  rotateFirstLoginCode,
} from "@/organization/firstLoginCodeService";

/**
 * Kurumun ilk giriş kodu (G1a, 2026-12-06): yalnız kurum yöneticisi görür.
 * Öğretmen ve öğrenci, giriş numarası + bu kodla ilk girişini yapar ve
 * kendi şifresini belirler. Kod herkese dağıtılır; sızarsa değiştirilir —
 * şifresini belirlemiş olanlar etkilenmez.
 */
export function FirstLoginCodeCard({
  organizationId,
}: {
  organizationId: string;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: firstLoginCodeKey(organizationId),
    queryFn: () => loadFirstLoginCode(organizationId),
    enabled: Boolean(organizationId),
  });
  const [confirming, setConfirming] = useState(false);
  const [rotating, setRotating] = useState(false);

  const rotate = async () => {
    setRotating(true);
    try {
      const code = await rotateFirstLoginCode(organizationId);
      queryClient.setQueryData(firstLoginCodeKey(organizationId), code);
      toast.success("İlk giriş kodu değiştirildi", {
        description:
          "Henüz girmemiş herkes yeni kodu kullanacak. Eski listeleri yeniden dağıtın.",
      });
      setConfirming(false);
    } catch (error) {
      toast.error("Kod değiştirilemedi", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="mt-6 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-600" aria-hidden />
            <p className="text-[13px] font-extrabold text-slate-800">
              İlk giriş kodu
            </p>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            Öğretmen ve öğrenciler ilk girişte giriş numarasını, şifre yerine bu
            kodu yazar; ardından kendi şifresini belirler. Kod listelerle
            birlikte herkese verilir. Kurum yöneticisi bu kodla giremez.
          </p>
        </div>
        <div className="shrink-0 sm:text-right">
          {query.isLoading ? (
            <Skeleton className="h-8 w-28" />
          ) : query.isError ? (
            <p role="alert" className="text-[11px] font-bold text-rose-600">
              Kod okunamadı
            </p>
          ) : (
            <p
              className="font-mono text-[22px] font-extrabold tracking-[.2em] text-slate-900"
              aria-label="Kurumun ilk giriş kodu"
            >
              {query.data ?? "—"}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <p className="text-[11px] font-semibold text-amber-800">
              Henüz girmemiş herkes yeni kodu kullanacak. Emin misiniz?
            </p>
            <button
              type="button"
              onClick={() => void rotate()}
              disabled={rotating}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-40"
            >
              {rotating ? "Değiştiriliyor…" : "Evet, değiştir"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={rotating}
              className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
            >
              Vazgeç
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            // Demo sitesinde kod değişmesin: ziyaretçiler aynı demoyu paylaşır.
            disabled={!query.isSuccess || isDemoSite}
            title={isDemoSite ? "Demo sitesinde kapalı" : undefined}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
          >
            Kodu değiştir (sızdıysa)
          </button>
        )}
      </div>
    </div>
  );
}
