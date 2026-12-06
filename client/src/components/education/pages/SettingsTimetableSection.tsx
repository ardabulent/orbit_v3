import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { TimetableForm } from "../generator/TimetableForm";
import { useLessonTimetable } from "../generator/useLessonTimetable";
import { CardSkeleton, EmptyState, ErrorState } from "../shared";

/**
 * Ayarlar → Ders Saatleri (U3a, karar 2026-12-06): kurumun ders saatleri
 * çizelgesi bir kez girilir; ders programı oluşturucu bu saatleri kullanır.
 * Yalnız yönetici; sunucu da denetler.
 */
export function SettingsTimetableSection() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const timetable = useLessonTimetable();

  return (
    <div>
      <h2 className="font-display text-[17px] font-extrabold tracking-[-.03em] text-slate-900">
        Ders saatleri
      </h2>
      <p className="mt-1 text-[12px] leading-5 text-slate-500">
        Kurumunuzda dersler hangi günler, kaçta başlıyor ve ne kadar sürüyor?
        Ders programı oluşturucu programı bu saatlere göre hazırlar. Var olan
        program bu ayardan etkilenmez.
      </p>

      <div className="mt-4">
        {isDemoMode ? (
          <EmptyState
            title="Demo modunda kapalı"
            description="Ders saatleri gerçek kurum hesabında girilir."
          />
        ) : timetable.isPending ? (
          <CardSkeleton />
        ) : timetable.isError ? (
          <ErrorState
            message="Ders saatleri alınamadı."
            onRetry={() => void timetable.refetch()}
          />
        ) : (
          <>
            {!timetable.data.isSaved ? (
              <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800">
                Henüz kaydedilmedi; aşağıdaki varsayılan saatler gösteriliyor.
              </p>
            ) : null}
            <TimetableForm
              organizationId={organizationId}
              initial={timetable.data}
            />
          </>
        )}
      </div>
    </div>
  );
}
