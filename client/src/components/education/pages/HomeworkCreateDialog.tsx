import { useState, useEffect, useMemo, useCallback } from "react";
import { Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FORM_INPUT,
  FORM_TEXTAREA,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
} from "../FormLayout";
import {
  createHomework,
  updateHomework,
  translateHomeworkError,
} from "@/education/homeworkService";
import {
  useHomeworkAttachments,
  useSubjects,
} from "@/education/educationQueries";
import {
  ATTACHMENT_ACCEPT,
  MAX_ATTACHMENTS_PER_HOMEWORK,
  formatFileSize,
  uploadHomeworkAttachment,
  validateAttachment,
} from "@/education/homeworkAttachmentService";
import { HomeworkAttachmentChips } from "./HomeworkAttachmentChips";
import { formatTrDate, getOrbitToday } from "@/education/trDate";
import { classes as demoClasses } from "../educationData";
import type { Homework, ClassGroup } from "../types";
import { useWritableClasses } from "../teachingScopeContext";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";

export type HomeworkCreateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate?: (item: Homework) => void;
  onUpdate?: (item: Homework) => void;
  onSaved?: () => Promise<void> | void;
  organizationId?: string;
  classes?: ClassGroup[];
  homework?: Homework | null;
};

export function HomeworkCreateDialog({
  open,
  onOpenChange,
  onCreate,
  onUpdate,
  onSaved,
  organizationId = "",
  classes: allClasses = [],
  homework = null,
}: HomeworkCreateDialogProps) {
  const isEditMode = Boolean(homework);
  const { identity } = useAuth();
  const teacherName = identity?.displayName?.trim() ?? "";
  const role = identity?.membership?.role;

  // Y2: görevle görünen ama okutulmayan sınıfta yazma düğmesi yok (yalnız deneyim; karar kurallarda).
  const classes = useWritableClasses(allClasses);
  const availableClasses = useMemo(() => {
    if (isDemoMode) {
      return teacherName
        ? demoClasses.filter(item => item.mentor === teacherName)
        : demoClasses;
    }
    if (role === "admin") {
      return classes;
    }
    const filtered = classes.filter(
      item =>
        (teacherName && item.mentor === teacherName) ||
        (identity?.membership?.membershipId &&
          item.mentorMembershipId === identity.membership.membershipId)
    );
    return filtered.length > 0 ? filtered : classes;
  }, [classes, teacherName, role, identity]);

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("__none__");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Çift kayıt engeli (R1b-2): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const [error, setError] = useState<string | null>(null);
  /** Kayıttan sonra yüklenecek ekler (4.19). */
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  // Düzenlemede ödevin var olan ekleri de sınıra sayılır (S0, en çok 10).
  const attachmentsQuery = useHomeworkAttachments({
    enabled: open && !isDemoMode,
  });
  const existingAttachmentCount = homework
    ? (attachmentsQuery.data ?? []).filter(a => a.homeworkId === homework.id)
        .length
    : 0;
  const attachmentRoom = Math.max(
    0,
    MAX_ATTACHMENTS_PER_HOMEWORK - existingAttachmentCount - pendingFiles.length
  );

  const subjectsQuery = useSubjects({
    organizationId,
    enabled: open && !isDemoMode && Boolean(organizationId),
  });

  const availableSubjects = useMemo(() => {
    if (isDemoMode) {
      return [
        { id: "Matematik", name: "Matematik" },
        { id: "Türkçe", name: "Türkçe" },
        { id: "Fizik", name: "Fizik" },
        { id: "Kimya", name: "Kimya" },
        { id: "Biyoloji", name: "Biyoloji" },
        { id: "Geometri", name: "Geometri" },
      ];
    }
    return (subjectsQuery.data?.rows ?? []).map(s => ({
      id: s.id,
      name: s.name,
    }));
  }, [subjectsQuery.data]);

  const resetForm = useCallback(() => {
    setClassId(availableClasses[0]?.id ?? availableClasses[0]?.name ?? "");
    setSubjectId("__none__");
    setTitle("");
    setDescription("");
    setDueDate("");
    setError(null);
    setSubmitting(false);
    setPendingFiles([]);
  }, [availableClasses]);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (homework) {
      const matchClass = availableClasses.find(
        c => c.id === homework.classId || c.name === homework.classGroup
      );
      setClassId(
        matchClass?.id ||
          matchClass?.name ||
          homework.classId ||
          homework.classGroup ||
          ""
      );
      setSubjectId(homework.subjectId ?? "__none__");
      setTitle(homework.title);
      setDescription(homework.description || "");
      // Doğrudan ISO alan: Türkçe metinden geri çözmek ikinci bir tarih
      // mantığı olurdu ve ay adı eşleşmezse sessizce boş tarih üretirdi.
      setDueDate(homework.rawDueDate);
      setError(null);
      setSubmitting(false);
      setPendingFiles([]);
    } else {
      resetForm();
    }
  }, [open, homework, resetForm, availableClasses]);

  const canSubmit =
    classId !== "" && title.trim() !== "" && dueDate !== "" && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0 || trimmedTitle.length > 200) {
      setError("Ödev başlığı 1 ile 200 karakter arasında olmalıdır.");
      return;
    }

    const selectedClass = availableClasses.find(
      c => c.id === classId || c.name === classId
    );
    const selectedClassName =
      selectedClass?.name || homework?.classGroup || classId;

    if (isDemoMode) {
      const selectedSubjectObj = availableSubjects.find(
        s => s.id === subjectId
      );
      const item: Homework = {
        id: isEditMode && homework ? homework.id : `hw-${Date.now()}`,
        classGroup: selectedClassName,
        classId: selectedClass?.id || homework?.classId,
        subject: selectedSubjectObj?.name ?? null,
        subjectId: selectedSubjectObj ? selectedSubjectObj.id : null,
        title: trimmedTitle,
        description: description.trim(),
        assignedBy: homework?.assignedBy ?? (teacherName || "Öğretmen"),
        assignedDate: homework?.assignedDate ?? formatTrDate(getOrbitToday()),
        dueDate: formatTrDate(dueDate),
        rawDueDate: dueDate,
        status: dueDate < getOrbitToday() ? "Süresi Doldu" : "Aktif",
      };

      if (isEditMode) {
        onUpdate?.(item);
        toast.success("Ödev güncellendi", {
          description: `"${item.title}" ödevi güncellendi.`,
        });
      } else {
        onCreate?.(item);
        toast.success("Ödev oluşturuldu", {
          description: `${selectedClassName} sınıfına "${item.title}" ödevi eklendi.`,
        });
      }

      resetForm();
      onOpenChange(false);
      return;
    }

    if (!organizationId) {
      setError("Kurum bilgisi bulunamadı.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let savedId: string | null = homework?.id ?? null;
      if (isEditMode && homework) {
        await updateHomework(organizationId, homework.id, {
          title: trimmedTitle,
          description: description.trim() || null,
          dueDate,
          subjectId: subjectId && subjectId !== "__none__" ? subjectId : null,
        });

        toast.success("Ödev güncellendi", {
          description: `"${trimmedTitle}" ödevi güncellendi.`,
        });
      } else {
        const content = {
          organizationId,
          classId: selectedClass?.id || classId,
          subjectId: subjectId && subjectId !== "__none__" ? subjectId : null,
          title: trimmedTitle,
          description: description.trim() || null,
          dueDate,
        };
        const created = await createHomework({
          ...content,
          id: submission.idFor(content),
        });
        submission.settle();

        savedId = created.id;
        toast.success("Ödev oluşturuldu", {
          description: `${selectedClassName} sınıfına "${trimmedTitle}" ödevi eklendi.`,
        });
      }

      // Ekler ödev kaydedildikten sonra yüklenir; biri başarısız olursa ödev
      // yine kayıtlıdır, kullanıcıya hangisinin yüklenmediği söylenir.
      if (savedId && pendingFiles.length > 0) {
        const failed: string[] = [];
        for (const file of pendingFiles) {
          try {
            await uploadHomeworkAttachment({
              organizationId,
              homeworkId: savedId,
              file,
            });
          } catch (uploadError: unknown) {
            console.error(
              "[homework-attachment] yükleme başarısız",
              uploadError
            );
            failed.push(file.name);
          }
        }
        // Ek listesi `onSaved` ile yenilenir (sayfa sahibi önbelleği bilir).
        if (failed.length > 0)
          toast.warning("Bazı ekler yüklenemedi", {
            description: `${failed.join(", ")} — ödevi düzenleyip yeniden ekleyebilirsiniz.`,
          });
      }

      if (onSaved) {
        await onSaved();
      }
      resetForm();
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = translateHomeworkError(err);
      setError(msg);
      toast.error(isEditMode ? "Ödev güncellenemedi" : "Ödev oluşturulamadı", {
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="bg-slate-50 sm:max-w-[600px]">
        <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? "Ödevi düzenle" : "Yeni ödev oluştur"}
            </DialogTitle>
            <DialogDescription>
              {isEditMode
                ? "Ödev detaylarını ve teslim tarihini güncelleyin."
                : "Sorumlu olduğunuz sınıflara ödev atayabilirsiniz."}
            </DialogDescription>
          </DialogHeader>

          <FormStep
            step={1}
            title="Sınıf ve ders"
            description="Ödevin verildiği sınıf ve ilgili ders."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Sınıf"
                hint={
                  isEditMode
                    ? "Sınıf bilgisi ödev oluşturulduktan sonra değiştirilemez."
                    : availableClasses.length === 0
                      ? "Ödev verilebilecek bir sınıf yok."
                      : undefined
                }
              >
                <ChoiceSelect
                  id="hw-class"
                  value={classId}
                  onChange={event => setClassId(event.target.value)}
                  disabled={
                    submitting || isEditMode || availableClasses.length === 0
                  }
                  className={FORM_INPUT}
                >
                  {/* Düzenlemede sınıf kilitli; ödevin kendi sınıfı gösterilir.
                      Öğretmenin seçebileceği sınıflar arasında olmasa bile
                      (yalnız rehberi olduğu sınıflar listelenir) kutu ilk
                      seçeneği göstermesin — 2026-12-02'de 11-A ödevi "12-A"
                      görünüyordu. */}
                  {isEditMode &&
                  homework &&
                  !availableClasses.some(
                    item => (item.id || item.name) === classId
                  ) ? (
                    <option value={classId}>{homework.classGroup}</option>
                  ) : null}
                  {availableClasses.length === 0 ? (
                    <option value="">Ödev verilebilecek bir sınıf yok</option>
                  ) : (
                    availableClasses.map(item => (
                      <option
                        key={item.id || item.name}
                        value={item.id || item.name}
                      >
                        {item.name}
                      </option>
                    ))
                  )}
                </ChoiceSelect>
              </FormField>
              <FormField label="Ders">
                <ChoiceSelect
                  id="hw-subject"
                  value={subjectId}
                  onChange={event => setSubjectId(event.target.value)}
                  disabled={submitting}
                  className={FORM_INPUT}
                >
                  <option value="__none__">Ders seçilmedi</option>
                  {availableSubjects.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
            </div>
          </FormStep>

          <FormStep
            step={2}
            title="Ödev"
            description="Öğrencinin göreceği başlık, açıklama ve son teslim günü."
          >
            <FormField label="Başlık">
              <Input
                id="hw-title"
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="Örn. Türev Uygulamaları Deneme Seti"
                disabled={submitting}
                className={FORM_INPUT}
              />
            </FormField>
            <FormField label="Açıklama">
              <Textarea
                id="hw-description"
                maxLength={5000}
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Ödevin kapsamı ve öğrencilerden beklenenler"
                disabled={submitting}
                className={FORM_TEXTAREA}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Son teslim tarihi">
                <Input
                  id="hw-due-date"
                  type="date"
                  value={dueDate}
                  onChange={event => setDueDate(event.target.value)}
                  disabled={submitting}
                  className={FORM_INPUT}
                />
              </FormField>
            </div>
          </FormStep>

          {!isDemoMode ? (
            <FormStep
              step={3}
              title="Ekler"
              description="İsteğe bağlı. PDF, JPG, PNG ya da DOCX; dosya başına en çok 10 MB, ödev başına en çok 10 dosya. Ödevi gören öğrenci ve veliler indirebilir."
            >
              {isEditMode && homework ? (
                <HomeworkAttachmentChips homeworkId={homework.id} canRemove />
              ) : null}
              {pendingFiles.length > 0 ? (
                <ul
                  className="min-w-0 space-y-1.5"
                  aria-label="Eklenecek dosyalar"
                >
                  {pendingFiles.map((file, index) => (
                    <li
                      key={`${file.name}-${index}`}
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-[12px]"
                    >
                      <Paperclip
                        className="h-3.5 w-3.5 text-slate-400"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-700">
                        {file.name}
                      </span>
                      <span className="shrink-0 text-slate-400">
                        {formatFileSize(file.size)}
                        <span className="hidden sm:inline">
                          {" "}
                          · kaydedince yüklenecek
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles(files =>
                            files.filter((_, i) => i !== index)
                          )
                        }
                        aria-label={`${file.name} dosyasını çıkar`}
                        className="shrink-0 text-slate-400 transition hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <label
                className={
                  "inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-bold text-slate-700 transition " +
                  (attachmentRoom === 0
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:bg-slate-50")
                }
                title={
                  attachmentRoom === 0
                    ? `Bir ödeve en çok ${MAX_ATTACHMENTS_PER_HOMEWORK} dosya eklenebilir`
                    : undefined
                }
              >
                <Paperclip className="h-4 w-4" aria-hidden />
                Dosya ekle
                <input
                  type="file"
                  multiple
                  accept={ATTACHMENT_ACCEPT}
                  disabled={submitting || attachmentRoom === 0}
                  className="sr-only"
                  onChange={event => {
                    const chosen = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    const problems = chosen
                      .map(file => validateAttachment(file))
                      .filter((problem): problem is string => Boolean(problem));
                    const valid = chosen.filter(
                      file => !validateAttachment(file)
                    );
                    const accepted = valid.slice(0, attachmentRoom);
                    if (valid.length > accepted.length)
                      problems.push(
                        `Bir ödeve en çok ${MAX_ATTACHMENTS_PER_HOMEWORK} dosya eklenebilir; ${valid.length - accepted.length} dosya alınmadı.`
                      );
                    if (problems.length > 0)
                      toast.error("Bazı dosyalar eklenemedi", {
                        description: problems.join(" "),
                      });
                    setPendingFiles(files => [...files, ...accepted]);
                  }}
                />
              </label>
            </FormStep>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700"
            >
              {error}
            </p>
          ) : null}

          <FormFooter
            onCancel={() => {
              resetForm();
              onOpenChange(false);
            }}
            cancelDisabled={submitting}
          >
            <button
              type="submit"
              disabled={!canSubmit}
              className={PRIMARY_BUTTON}
            >
              {submitting
                ? "Kaydediliyor…"
                : isEditMode
                  ? "Değişiklikleri kaydet"
                  : "Ödevi Oluştur"}
            </button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
