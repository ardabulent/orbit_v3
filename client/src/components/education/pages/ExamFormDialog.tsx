import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  FORM_INPUT,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
} from "../FormLayout";
import {
  createExam,
  updateExam,
  translateExamError,
  type LatestExamDetail,
} from "@/education/examService";
import {
  loadExamSections,
  saveExamSections,
  type ExamSection,
  type SectionDraft,
} from "@/education/examNetService";
import { getOrbitToday } from "@/education/trDate";
import { useSettingsBranches } from "@/settings/settingsQueries";
import type { ClassGroup } from "../types";
import { ExamSectionsEditor } from "./ExamSectionsEditor";
import {
  SCORING_OPTIONS,
  choiceOf,
  penaltyOf,
  validateSections,
  type ScoringChoice,
} from "./examSections";
import { isNetExam } from "@/education/examScoring";
import { useWritableClasses } from "../teachingScopeContext";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";

export type ExamFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * ⚠️ `onDone` yalnız kimliği değil **gerçek değerleri** taşıyor ve bu bir
   * düzeltme (v1.4 ara denetimi). Eskiden `(newExamId: string)` idi ve çağıran
   * ekran eksik alanları uyduruyordu: ad "Yeni Sınav", tarih bugün, tam puan
   * null. Kullanıcı o üçünü de az önce yazmıştı (K-03).
   */
  onDone: (exam: LatestExamDetail) => void;
  /** Doluysa diyalog DÜZENLEME kipindedir. */
  exam?: LatestExamDetail | null;
  organizationId: string;
  classes: ClassGroup[];
  /** Yönetici: şube ve kurum geneli kapsamı seçilebilir (asıl sınır RLS'te). */
  canChooseWide?: boolean;
  /** Yeni sınavın açılıştaki puanlaması (4.12): açık sekmeye göre. */
  defaultScoring?: ScoringChoice;
};

/** Şube listesini okuyup bildirir; yalnız açık pencerede çizilir. */
function BranchLoader({
  organizationId,
  onLoaded,
}: {
  organizationId: string;
  onLoaded: (branches: { id: string; name: string }[]) => void;
}) {
  const { data } = useSettingsBranches(organizationId);
  useEffect(() => {
    if (data) onLoaded(data.map(b => ({ id: b.id, name: b.name })));
  }, [data, onLoaded]);
  return null;
}

export function ExamFormDialog({
  open,
  onOpenChange,
  onDone,
  organizationId,
  classes: allClasses = [],
  exam = null,
  canChooseWide = false,
  defaultScoring = "score",
}: ExamFormDialogProps) {
  // Y2: sınıf seçimi yalnız yazabildiği sınıflardan (yalnız deneyim; karar kurallarda).
  const classes = useWritableClasses(allClasses);
  const [name, setName] = useState("");
  // Kapsam (1.5, 2026-10-23): "class:<id>", "branch:<id>" ya da "org".
  // Şube ve kurum geneli yalnız yöneticiye; asıl sınır RLS'te (öğretmen
  // sınıfsız sınav açamaz).
  const [scope, setScope] = useState("");
  const isAdmin = canChooseWide;
  // Şubeler pencerenin içindeki alt bileşende okunur (pencere kapalıyken
  // çizilmez; sayfa testleri sağlayıcısız çizer) ve buraya bildirilir.
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const classId = scope.startsWith("class:") ? scope.slice(6) : null;
  const branchId = scope.startsWith("branch:") ? scope.slice(7) : null;
  const [examDate, setExamDate] = useState(() => getOrbitToday());
  const [maxScore, setMaxScore] = useState("");
  // Deneme netleri (karar 2026-09-28): tek puan ya da ders ders net.
  const [scoring, setScoring] = useState<ScoringChoice>("score");
  const [drafts, setDrafts] = useState<SectionDraft[]>([]);
  const [existingSections, setExistingSections] = useState<ExamSection[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Çift kayıt engeli (R1b-2): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(exam?.name ?? "");
      setScope(
        exam
          ? exam.classId
            ? `class:${exam.classId}`
            : exam.branchId
              ? `branch:${exam.branchId}`
              : "org"
          : classes[0]
            ? `class:${classes[0].id}`
            : isAdmin
              ? "org"
              : ""
      );
      setExamDate(exam?.examDate ?? getOrbitToday());
      setMaxScore(exam?.maxScore != null ? String(exam.maxScore) : "");
      setScoring(exam ? choiceOf(exam.netPenalty) : defaultScoring);
      setSectionsLoading(isNetExam(exam?.netPenalty));
      setDrafts([]);
      setExistingSections([]);
      setError(null);
      setSubmitting(false);
    }
  }, [open, classes, exam, isAdmin, defaultScoring]);

  // Düzenlenen netli sınavın bölümleri.
  const editingNetExamId =
    open && exam && isNetExam(exam.netPenalty) ? exam.id : null;
  useEffect(() => {
    if (!editingNetExamId) return;
    let ignore = false;
    loadExamSections(editingNetExamId)
      .then(sections => {
        if (ignore) return;
        setExistingSections(sections);
        setDrafts(
          sections.map(section => ({
            id: section.id,
            subjectId: section.subjectId,
            name: section.name,
            questionCount: section.questionCount,
          }))
        );
      })
      .catch((err: unknown) => {
        if (!ignore) setError(translateExamError(err));
      })
      .finally(() => {
        if (!ignore) setSectionsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [editingNetExamId]);

  const isNet = scoring !== "score";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Sınav adı zorunludur.");
      return;
    }
    if (trimmedName.length > 160) {
      setError(translateExamError({ code: "23514" }));
      return;
    }
    if (!scope) {
      setError("Lütfen sınavın kimlere ait olduğunu seçin.");
      return;
    }

    if (isNet) {
      const sectionError = validateSections(drafts);
      if (sectionError) {
        setError(sectionError);
        return;
      }
    }

    let parsedMaxScore: number | null = null;
    // Netli sınavda tam puan girilmez; bölümlerin soru sayısı yeter.
    if (!isNet && maxScore.trim() !== "") {
      const parsed = Number(maxScore);
      if (Number.isNaN(parsed) || parsed <= 0) {
        setError("Tam puan pozitif bir sayı olmalıdır.");
        return;
      }
      parsedMaxScore = parsed;
    }

    if (!organizationId) {
      setError("Kurum bilgisi bulunamadı.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let examId: string;
      if (exam) {
        await updateExam(organizationId, exam.id, {
          classId,
          branchId,
          name: trimmedName,
          examDate,
          maxScore: parsedMaxScore,
          netPenalty: penaltyOf(scoring),
        });
        examId = exam.id;
      } else {
        const content = {
          organizationId,
          classId,
          branchId,
          name: trimmedName,
          examDate,
          maxScore: parsedMaxScore,
          netPenalty: penaltyOf(scoring),
        };
        const created = await createExam({
          ...content,
          id: submission.idFor(content),
        });
        examId = created.id;
      }
      if (isNet) {
        await saveExamSections(
          organizationId,
          examId,
          drafts,
          existingSections
        );
      }

      submission.settle();
      toast.success(exam ? "Sınav güncellendi" : "Sınav oluşturuldu", {
        description: `${trimmedName} sınavı kaydedildi.`,
      });
      onOpenChange(false);
      // Uydurma yok: ekrana giden değerler kullanıcının az önce yazdıkları.
      onDone({
        id: examId,
        name: trimmedName,
        examDate,
        maxScore: parsedMaxScore,
        classId,
        className: classes.find(c => c.id === classId)?.name ?? null,
        branchId,
        branchName: branches.find(b => b.id === branchId)?.name ?? null,
        participantCount: exam?.participantCount ?? null,
        netPenalty: penaltyOf(scoring),
      });
    } catch (err: unknown) {
      const msg = translateExamError(err);
      setError(msg);
      toast.error(exam ? "Sınav güncellenemedi" : "Sınav oluşturulamadı", {
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-50 sm:max-w-[620px]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {exam ? "Sınavı Düzenle" : "Yeni Sınav Oluştur"}
            </DialogTitle>
            <DialogDescription>
              {exam
                ? "Sınavın adını, tarihini, kapsamını ve tam puanını güncelleyin."
                : "Bir sınıf, bir şube ya da bütün kurum için sınav kaydı oluşturun ve sonuç girişini başlatın."}
            </DialogDescription>
          </DialogHeader>

          <FormStep
            step={1}
            title="Sınav ve katılanlar"
            description="Sınavın adı ve kimlerin gireceği."
          >
            <FormField label="Sınav adı *">
              <Input
                id="exam-name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Örn. TYT Deneme 01"
                disabled={submitting}
                className={FORM_INPUT}
              />
            </FormField>
            <FormField
              label="Kimler girecek *"
              hint={
                scope && !classId
                  ? `Sonuç ekranında ${branchId ? "bu şubenin" : "kurumun"} bütün öğrencileri listelenir; sınıfa göre süzebilirsiniz. Dosyadan aktarma numarayla hepsini eşler.`
                  : undefined
              }
            >
              <ChoiceSelect
                id="exam-class"
                value={scope}
                onChange={e => setScope(e.target.value)}
                disabled={submitting || (classes.length === 0 && !isAdmin)}
                className={FORM_INPUT}
              >
                {classes.length === 0 && !isAdmin ? (
                  <option value="">Kayıtlı sınıf yok</option>
                ) : null}
                {classes.length > 0 ? (
                  <optgroup label="Sınıf">
                    {classes.map(cls => (
                      <option key={cls.id} value={`class:${cls.id}`}>
                        {cls.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {isAdmin ? (
                  <optgroup label="Ortak deneme">
                    <option value="org">Kurum geneli (bütün öğrenciler)</option>
                    {branches.length > 1
                      ? branches.map(branch => (
                          <option key={branch.id} value={`branch:${branch.id}`}>
                            {branch.name} şubesi geneli
                          </option>
                        ))
                      : null}
                  </optgroup>
                ) : null}
              </ChoiceSelect>
            </FormField>
            {isAdmin ? (
              <BranchLoader
                organizationId={organizationId}
                onLoaded={setBranches}
              />
            ) : null}
          </FormStep>

          <FormStep
            step={2}
            title="Tarih ve puanlama"
            description="Deneme sınavında ders ders doğru/yanlış ve net; okul sınavında tek puan."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Tarih *">
                <Input
                  id="exam-date"
                  type="date"
                  value={examDate}
                  onChange={e => setExamDate(e.target.value)}
                  disabled={submitting}
                  className={FORM_INPUT}
                />
              </FormField>
              <FormField
                label="Puanlama"
                hint={
                  exam
                    ? "Sonuç girildikten sonra tek puan ile net arasında geçiş yapılamaz."
                    : undefined
                }
              >
                <ChoiceSelect
                  id="exam-scoring"
                  value={scoring}
                  onChange={e => setScoring(e.target.value as ScoringChoice)}
                  disabled={submitting}
                  className={FORM_INPUT}
                >
                  {SCORING_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
            </div>
            {isNet ? (
              sectionsLoading ? (
                <p className="text-[12px] text-slate-500">
                  Dersler yükleniyor…
                </p>
              ) : (
                <ExamSectionsEditor
                  drafts={drafts}
                  onChange={setDrafts}
                  onTemplate={penalty => setScoring(penalty === 3 ? "3" : "4")}
                  disabled={submitting}
                />
              )
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Tam puan" hint="İsteğe bağlı.">
                  <Input
                    id="exam-max-score"
                    type="number"
                    step="any"
                    value={maxScore}
                    onChange={e => setMaxScore(e.target.value)}
                    placeholder="Örn. 100 veya 500"
                    disabled={submitting}
                    className={FORM_INPUT}
                  />
                </FormField>
              </div>
            )}
          </FormStep>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700"
            >
              {error}
            </p>
          ) : null}

          <FormFooter
            onCancel={() => onOpenChange(false)}
            cancelDisabled={submitting}
          >
            <button
              type="submit"
              disabled={submitting || !name.trim() || !scope}
              className={PRIMARY_BUTTON}
            >
              {submitting
                ? exam
                  ? "Kaydediliyor…"
                  : "Oluşturuluyor…"
                : exam
                  ? "Değişiklikleri Kaydet"
                  : "Sınavı Oluştur"}
            </button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
