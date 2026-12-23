import { useState } from "react";
import { isDemoMode } from "@/auth/runtime";
import type { ExamListItem } from "@/education/examNetService";
import type { LatestExamDetail } from "@/education/examService";
import { getOrbitToday } from "@/education/trDate";
import { CardSkeleton, ErrorState, PageHeader } from "../shared";
import { ExamDetailView, type ExamDetailViewProps } from "./ExamDetailView";
import { ExamFormDialog } from "./ExamFormDialog";
import { ExamList } from "./ExamList";
import {
  EXAM_KIND_LABELS,
  defaultExamKind,
  defaultTrialScoring,
  examKindOf,
  type ExamKind,
} from "./examSections";
import { StudentExamsView } from "./StudentExamsView";
import { useSubviewHistory } from "../subviewHistory";
import { ChoiceSelect } from "@/components/ChoiceSelect";

export type AssessmentsPageProps = ExamDetailViewProps & {
  /**
   * Yönetici/öğretmen için sınav listesi (C-07). `isLoading`, `error` ve
   * `onRetry` bu rollerde listenin durumudur.
   */
  exams?: ExamListItem[];
  examsTruncated?: boolean;
};

function toDetail(exam: ExamListItem): LatestExamDetail {
  return {
    id: exam.id,
    name: exam.name,
    examDate: exam.examDate,
    maxScore: exam.maxScore,
    classId: exam.classId ?? null,
    className: exam.className,
    branchId: exam.branchId ?? null,
    branchName: exam.branchName ?? null,
    participantCount: exam.resultCount,
    netPenalty: exam.netPenalty,
  };
}

/**
 * Sınavlar (karar 2026-09-28, C-07).
 *
 * Yönetici ve öğretmen: "Deneme sınavları" ve "Okul sınavları" sekmeleri
 * (4.12, 2026-11-30), her birinde yaklaşan/geçmiş liste (sınıf süzgeçli);
 * sınava tıklayınca detay — tek puanlı sınavda puan tablosu, netli sınavda
 * ders ders doğru/yanlış. "Yeni sınav" yalnız sayfa başlığında; eskiden bir
 * sınavın düğmeleri arasında durup o sınava aitmiş gibi görünüyordu.
 *
 * Öğrenci ve veli: yaklaşan sınavlar ve sonuçlar (`StudentExamsView`).
 * Demo: son sınavın görünümü.
 */
export function AssessmentsPage(props: AssessmentsPageProps) {
  const {
    role,
    exams = [],
    examsTruncated = false,
    isLoading = false,
    error = null,
    onRetry,
    isDemo = isDemoMode,
    organizationId = "",
    classes = [],
    onSaved,
  } = props;
  const activeDemo = isDemoMode && isDemo;
  const isStaff = role === "admin" || role === "teacher";
  const [selected, setSelected] = useState<LatestExamDetail | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [classFilter, setClassFilter] = useState("");
  const [chosenKind, setChosenKind] = useState<ExamKind | null>(null);
  const kind = chosenKind ?? defaultExamKind(exams);
  // Geri tuşu önce sınav detayını kapatır (2026-12-02). Kanca erken
  // dönüşlerden önce çağrılır; demo ve öğrenci görünümünde detay açılmaz.
  useSubviewHistory(Boolean(selected), () => setSelected(null));

  if (activeDemo) return <ExamDetailView {...props} />;
  // Öğrenci ve veli: kendi sınavları, netleri ve sınıf ortalaması.
  if (!isStaff) return <StudentExamsView role={role} />;

  const today = getOrbitToday();
  const ofKind = exams.filter(exam => examKindOf(exam) === kind);
  const shown = classFilter
    ? ofKind.filter(exam => exam.classId === classFilter)
    : ofKind;
  // Açık sınavın başlığındaki katılımcı sayısı listeden canlı okunur;
  // açıldığı andaki kopya sonuç kaydından sonra eskiyordu.
  const liveSelected = selected
    ? exams.find(exam => exam.id === selected.id)
    : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Ölçme ve değerlendirme"
        title="Sınavlar ve başarı"
        description="Önce sınav kaydını açın, sonra listedeki sınava tıklayıp öğrencilerin sonuçlarını girin (ders ders net ya da tek puan). Sınav duyurusu İletişim sekmesinden yapılır."
        action="Yeni sınav"
        onAction={() => setCreateOpen(true)}
      />

      {selected ? (
        <ExamDetailView
          {...props}
          key={selected.id}
          exam={selected}
          liveParticipantCount={liveSelected?.resultCount}
          embedded
          onBack={() => setSelected(null)}
        />
      ) : isLoading ? (
        <CardSkeleton className="mt-6" />
      ) : error ? (
        <ErrorState
          className="mt-6"
          title="Sınav bilgileri görüntülenemedi"
          message={
            error.message || "Sınav bilgileri yüklenirken bir hata oluştu."
          }
          onRetry={onRetry}
        />
      ) : (
        <div className="mt-6">
          <div
            role="tablist"
            aria-label="Sınav türü"
            className="mb-3 inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1"
          >
            {(["trial", "school"] as const).map(value => {
              const count = exams.filter(
                exam => examKindOf(exam) === value
              ).length;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={kind === value}
                  onClick={() => setChosenKind(value)}
                  className={`rounded-lg px-4 py-1.5 text-[12px] font-bold transition ${
                    kind === value
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {EXAM_KIND_LABELS[value]}
                  <span
                    className={`ml-1.5 font-semibold ${kind === value ? "text-slate-300" : "text-slate-400"}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mb-4 text-[11px] text-slate-500">
            {kind === "trial"
              ? "YKS ve LGS denemeleri: ders ders doğru / yanlış, net hesabı. Sonuçlar elle ya da optik okuyucunun Excel dosyasından girilir."
              : "Yazılı ve quiz gibi tek puanlı sınavlar: her öğrenciye bir puan."}
          </p>
          {classes.length > 1 ? (
            <label className="mb-4 flex items-center gap-2 text-[11px] font-bold text-slate-500">
              Sınıf
              <ChoiceSelect
                value={classFilter}
                onChange={e => setClassFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-semibold text-slate-800"
              >
                <option value="">Tümü</option>
                {classes.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </ChoiceSelect>
            </label>
          ) : null}
          {examsTruncated ? (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
              Liste üst sınıra ulaştı; en eski sınavlar gösterilmiyor.
            </p>
          ) : null}
          <ExamList
            rows={shown}
            // Hiç sınav yoksa genel boş durum; öbür türde sınav varsa sekmeye özgü.
            {...(exams.length > 0
              ? {
                  emptyTitle:
                    kind === "trial"
                      ? "Henüz deneme yok"
                      : "Henüz okul sınavı yok",
                  emptyDescription:
                    kind === "trial"
                      ? "'Yeni sınav'da puanlamayı \"Ders ders net\" seçin."
                      : "'Yeni sınav'da puanlamayı \"Tek puan\" seçin.",
                }
              : {})}
            today={today}
            onOpen={exam => setSelected(toDetail(exam))}
            classStudentCounts={
              new Map((classes ?? []).map(c => [c.id, c.studentCount]))
            }
          />
        </div>
      )}

      <ExamFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        organizationId={organizationId}
        classes={classes}
        canChooseWide={role === "admin"}
        defaultScoring={kind === "trial" ? defaultTrialScoring(exams) : "score"}
        onDone={exam => {
          void onSaved?.();
          setChosenKind(examKindOf(exam));
          setSelected(exam);
        }}
      />
    </>
  );
}
