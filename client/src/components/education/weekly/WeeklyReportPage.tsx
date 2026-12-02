import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useStudents } from "@/education/educationQueries";
import { formatTrDate, getOrbitToday } from "@/education/trDate";
import { PrintPortal } from "@/components/credentials/PrintPortal";
import { useGuardianChild } from "../guardianChild/guardianChildState";
import { CardSkeleton, EmptyState, ErrorState, PageHeader } from "../shared";
import type { Role, Section } from "../types";
import { StaffWeeklyReport } from "./StaffWeeklyReport";
import { StudentWeeklyReport } from "./StudentWeeklyReport";
import { MAX_WEEKS_BACK, weekRange } from "./weeklyReport";

/**
 * Haftalık Rapor sekmesi (ana plan 4.18, karar 2026-12-02).
 *
 * E-posta yerine sistem içi sayfa: varsayılan geçen hafta (Pzt–Paz), «» ile
 * 10 hafta geriye gidilir; en son haftada altta "Bu haftanın planı" var.
 * Açılınca o anki veriden hesaplanır. "Yazdır / PDF" raporun bir kopyasını
 * yazdırma köküne (`PrintPortal`) basar ve tarayıcının yazdırma penceresini
 * açar.
 *
 * Düzeltme (2026-12-02, kurum sahibi: "pdf oluştur … boş sayfa
 * gösteriyor"): ilk sürüm doğrudan `window.print()` çağırıyordu. Ama
 * `index.css`'teki genel yazdırma kuralı yazdırma kökü dışındaki HER ŞEYİ
 * gizler (hesap fişleri için, 2026-10-23); sayfa `#root` içinde olduğu için
 * baskı boş çıkıyordu. Yazdırılacak her yeni şey `PrintPortal`dan geçmeli.
 */
export function WeeklyReportPage({
  role,
  onNavigate,
  onOpenStudent,
}: {
  role: Role;
  onNavigate: (section: Section) => void;
  onOpenStudent: (studentId: string) => void;
}) {
  const today = getOrbitToday();
  const [offset, setOffset] = useState(-1);
  const week = weekRange(today, offset);
  const isLatest = offset === -1;
  const [printing, setPrinting] = useState(false);

  // Kopya yazdırma köküne basıldıktan sonra pencereyi aç; kapanınca sök.
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const frame = window.requestAnimationFrame(() => window.print());
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const report = isDemoMode ? (
    <div className="mt-6">
      <EmptyState
        title="Demo modunda haftalık rapor yok"
        description="Rapor gerçek kayıtlardan hesaplanır."
      />
    </div>
  ) : role === "admin" || role === "teacher" ? (
    <StaffWeeklyReport
      role={role}
      week={week}
      today={today}
      isLatest={isLatest}
      onNavigate={onNavigate}
      onOpenStudent={onOpenStudent}
    />
  ) : role === "student" ? (
    <OwnStudentReport week={week} today={today} isLatest={isLatest} />
  ) : (
    <ChildReport week={week} today={today} isLatest={isLatest} />
  );

  return (
    <>
      <PageHeader
        eyebrow="Haftanın raporu"
        title="Haftalık Rapor"
        description="Geçen haftanın özeti ve bu haftanın planı. Sayılar sayfa açıldığında o anki kayıtlardan hesaplanır."
      />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            aria-label="Önceki hafta"
            disabled={offset <= -MAX_WEEKS_BACK}
            onClick={() => setOffset(value => value - 1)}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[180px] px-2 text-center text-[12px] font-bold text-slate-800">
            {formatTrDate(week.start)} – {formatTrDate(week.end)}
            {isLatest ? (
              <span className="ml-1.5 font-semibold text-slate-400">
                · geçen hafta
              </span>
            ) : null}
          </span>
          <button
            type="button"
            aria-label="Sonraki hafta"
            disabled={isLatest}
            onClick={() => setOffset(value => value + 1)}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setPrinting(true)}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" aria-hidden />
          Yazdır / PDF
        </button>
      </div>
      {report}
      {printing ? (
        <PrintPortal>
          <div className="p-6 text-slate-900">
            <h1 className="text-[18px] font-extrabold">Haftalık Rapor</h1>
            <p className="mt-1 text-[12px] font-bold text-slate-700">
              {formatTrDate(week.start)} – {formatTrDate(week.end)} haftası
            </p>
            {report}
          </div>
        </PrintPortal>
      ) : null}
    </>
  );
}

type WeekProps = {
  week: ReturnType<typeof weekRange>;
  today: string;
  isLatest: boolean;
};

function OwnStudentReport(props: WeekProps) {
  const students = useStudents();
  const studentId = students.data?.rows[0]?.id ?? null;
  if (students.isPending) return <CardSkeleton className="mt-6" />;
  if (students.isError)
    return (
      <ErrorState
        className="mt-6"
        message="Öğrenci kaydınız alınamadı."
        onRetry={() => void students.refetch()}
      />
    );
  if (!studentId)
    return (
      <div className="mt-6">
        <EmptyState
          title="Öğrenci kaydı bağlı değil"
          description="Hesabınız bir öğrenci kaydına bağlandığında rapor görünür."
        />
      </div>
    );
  return <StudentWeeklyReport studentId={studentId} {...props} />;
}

function ChildReport(props: WeekProps) {
  const { child, isLoading, isError, retry } = useGuardianChild();
  if (isLoading && !child) return <CardSkeleton className="mt-6" />;
  if (isError && !child)
    return (
      <ErrorState
        className="mt-6"
        message="Öğrenci bilgileri alınamadı."
        onRetry={retry}
      />
    );
  if (!child)
    return (
      <div className="mt-6">
        <EmptyState
          title="Bağlı öğrenci yok"
          description="Kurum sizi bir öğrenciye bağladığında rapor görünür."
        />
      </div>
    );
  return (
    <StudentWeeklyReport
      key={child.id}
      studentId={child.id}
      studentName={child.name}
      {...props}
    />
  );
}
