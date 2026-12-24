import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import { educationKeys, useSubjects } from "@/education/educationQueries";
import {
  addMistakeEntry,
  archiveMistakeEntry,
  attachMistakePhoto,
  removeMistakePhoto,
  loadMistakeEntries,
  loadMistakeSuggestions,
  setMistakeStatus,
  topicSuggestions,
  updateMistakeEntry,
  withoutTaken,
  type MistakeDraft,
  type MistakeEntry,
  type MistakeStatus,
  type MistakeSuggestion,
} from "@/education/mistakeNotebookService";
import { CardSkeleton, EmptyState, ErrorState } from "../shared";
import { MistakeEntryCard } from "./MistakeEntryCard";
import { MistakeEntryDialog, type PhotoChange } from "./MistakeEntryDialog";
import { compressPhoto } from "@/education/mistakePhoto";
import { FavoriteQuestions } from "../ai/FavoriteQuestions";
import { MistakeSuggestions } from "./MistakeSuggestions";
import { suggestionLabel } from "./mistakeLabels";
import { MistakeNotebookPrint } from "./MistakeNotebookPrint";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";

type Editing =
  | { kind: "new"; draft: MistakeDraft; sourceLabel?: string }
  | { kind: "edit"; entry: MistakeEntry };

const SELECT =
  "h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] outline-none focus:border-blue-500";

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * Bir öğrencinin yanlış defteri (ana plan 4.21 A). `canEdit` yalnız
 * öğrencinin kendisinde; veli, öğretmen ve yönetici okur (RLS de böyle).
 */
export function MistakeNotebook({
  studentId,
  canEdit,
  studentName = null,
}: {
  studentId: string;
  canEdit: boolean;
  /** PDF başlığı için. */
  studentName?: string | null;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  // Çift kayıt engeli (R1b-2): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const entriesQuery = useQuery({
    queryKey: educationKeys.mistakeEntries(studentId),
    queryFn: () => loadMistakeEntries(studentId),
  });
  const entries = useMemo(() => entriesQuery.data ?? [], [entriesQuery.data]);
  const suggestionsQuery = useQuery({
    queryKey: educationKeys.mistakeSuggestions(studentId),
    // Ham öneriler; defterdekiler aşağıda güncel kayıtlarla çıkarılır.
    queryFn: () => loadMistakeSuggestions(studentId, []),
    enabled: canEdit,
  });
  const suggestions = useMemo(
    () => withoutTaken(suggestionsQuery.data ?? [], entries),
    [suggestionsQuery.data, entries]
  );
  const subjectsQuery = useSubjects();
  const subjects = useMemo(
    () =>
      (subjectsQuery.data?.rows ?? []).map(s => ({ id: s.id, name: s.name })),
    [subjectsQuery.data]
  );

  const [status, setStatus] = useState<MistakeStatus | "all">("review");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [topicFilter, setTopicFilter] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // PDF (4.21 C): kopya yazdırma köküne basılır, fotoğraflar yüklenince
  // yazdırma penceresi açılır, pencere kapanınca kopya sökülür.
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, [printing]);

  const topics = useMemo(() => topicSuggestions(entries), [entries]);
  const subjectName = (id: string | null) =>
    subjects.find(s => s.id === id)?.name ?? null;
  const shown = entries.filter(
    e =>
      (status === "all" || e.status === status) &&
      (!subjectFilter || e.subjectId === subjectFilter) &&
      (!topicFilter ||
        e.topic.toLocaleLowerCase("tr") === topicFilter.toLocaleLowerCase("tr"))
  );
  const counts = {
    review: entries.filter(e => e.status === "review").length,
    learned: entries.filter(e => e.status === "learned").length,
  };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: educationKeys.mistakeEntries(studentId),
      }),
      queryClient.invalidateQueries({
        queryKey: educationKeys.mistakeSuggestions(studentId),
      }),
    ]);

  const save = async (draft: MistakeDraft, photo: PhotoChange) => {
    if (!editing) return;
    setSaving(true);
    let entryId: string;
    try {
      if (editing.kind === "new") {
        const content = { organizationId, studentId, draft };
        entryId = await addMistakeEntry({
          ...content,
          id: submission.idFor(content),
        });
        submission.settle();
      } else {
        entryId = editing.entry.id;
        await updateMistakeEntry(entryId, draft);
      }
    } catch (error) {
      toast.error(errorText(error, "Kayıt kaydedilemedi."));
      setSaving(false);
      return;
    }
    // Fotoğraf kayıttan sonra: başarısız olursa kayıt yerinde kalır,
    // kullanıcıya ayrıca söylenir (4.21 B).
    const previousPath =
      editing.kind === "edit" ? editing.entry.photoPath : null;
    try {
      if (photo.kind === "set")
        await attachMistakePhoto({
          organizationId,
          studentId,
          entryId,
          previousPath,
          photo: await compressPhoto(photo.file),
        });
      else if (photo.kind === "remove" && previousPath)
        await removeMistakePhoto(entryId, previousPath);
      toast.success(
        editing.kind === "new" ? "Deftere eklendi." : "Kayıt güncellendi."
      );
    } catch (error) {
      toast.error("Kayıt kaydedildi ama fotoğraf işlenemedi", {
        description: errorText(error, "Fotoğrafı yeniden deneyin."),
      });
    } finally {
      setEditing(null);
      await refresh();
      setSaving(false);
    }
  };

  const act = async (
    entry: MistakeEntry,
    action: () => Promise<void>,
    done: string
  ) => {
    setBusyId(entry.id);
    try {
      await action();
      await refresh();
      toast.success(done);
    } catch (error) {
      toast.error(errorText(error, "İşlem tamamlanamadı."));
    } finally {
      setBusyId(null);
    }
  };

  const fromSuggestion = (s: MistakeSuggestion) =>
    setEditing({
      kind: "new",
      sourceLabel: suggestionLabel(s),
      draft: {
        subjectId: s.subjectId,
        topic: "",
        note: "",
        status: "review",
        source: {
          examId: s.examId,
          sectionId: s.sectionId,
          questionNumber: s.questionNumber,
          givenAnswer: s.givenAnswer,
          correctAnswer: s.correctAnswer,
        },
      },
    });

  if (entriesQuery.isPending) return <CardSkeleton className="mt-6" />;
  if (entriesQuery.isError)
    return (
      <ErrorState
        className="mt-6"
        message={errorText(entriesQuery.error, "Yanlış defteri yüklenemedi.")}
        onRetry={() => void entriesQuery.refetch()}
      />
    );

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {(
              [
                ["review", `Tekrar edilecek (${counts.review})`],
                ["learned", `Öğrendim (${counts.learned})`],
                ["all", "Tümü"],
              ] as [MistakeStatus | "all", string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                  status === value
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <ChoiceSelect
            aria-label="Derse göre süz"
            className={SELECT}
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
          >
            <option value="">Bütün dersler</option>
            {subjects
              .filter(s => entries.some(e => e.subjectId === s.id))
              .map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </ChoiceSelect>
          {topics.length > 0 ? (
            <ChoiceSelect
              aria-label="Konuya göre süz"
              className={SELECT}
              value={topicFilter}
              onChange={e => setTopicFilter(e.target.value)}
            >
              <option value="">Bütün konular</option>
              {topics.map(topic => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </ChoiceSelect>
          ) : null}
        </div>
        <div className="flex gap-2">
          {entries.length > 0 ? (
            <button
              type="button"
              disabled={printing || shown.length === 0}
              onClick={() => setPrinting(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden />
              {printing ? "Hazırlanıyor…" : "PDF indir"}
            </button>
          ) : null}
          {canEdit ? (
            <button
              type="button"
              onClick={() =>
                setEditing({
                  kind: "new",
                  draft: {
                    subjectId: null,
                    topic: "",
                    note: "",
                    status: "review",
                  },
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-[11px] font-bold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Soru ekle
            </button>
          ) : null}
        </div>
      </div>

      {printing ? (
        <MistakeNotebookPrint
          entries={shown}
          subjectName={subjectName}
          studentName={studentName}
          filterLabel={[
            status === "all"
              ? "Tüm kayıtlar"
              : status === "learned"
                ? "Öğrendiklerim"
                : "Tekrar edilecekler",
            subjectFilter ? subjectName(subjectFilter) : null,
            topicFilter || null,
          ]
            .filter(Boolean)
            .join(" · ")}
          onReady={() => window.print()}
        />
      ) : null}

      {canEdit ? (
        <MistakeSuggestions suggestions={suggestions} onAdd={fromSuggestion} />
      ) : null}

      {/* C2 (2026-12-24): öğrencinin favori soruları defterde ayrı bölüm. */}
      {canEdit ? <FavoriteQuestions variant="student" /> : null}

      {entries.length === 0 ? (
        <EmptyState
          title="Defter boş"
          description={
            canEdit
              ? "Yapamadığın soruları dersi ve konusuyla ekle; tekrar ettikçe “Öğrendim” diye işaretle."
              : "Öğrenci henüz deftere soru eklemedi."
          }
        />
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-[12px] text-slate-500">
          Bu süzgeçte kayıt yok.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map(entry => (
            <MistakeEntryCard
              key={entry.id}
              entry={entry}
              subjectName={subjectName(entry.subjectId)}
              canEdit={canEdit}
              busy={busyId === entry.id}
              onEdit={() => setEditing({ kind: "edit", entry })}
              onToggleStatus={() =>
                void act(
                  entry,
                  () =>
                    setMistakeStatus(
                      entry.id,
                      entry.status === "learned" ? "review" : "learned"
                    ),
                  entry.status === "learned"
                    ? "Tekrar edilecekler arasına alındı."
                    : "Öğrendim olarak işaretlendi."
                )
              }
              onArchive={() =>
                void act(
                  entry,
                  () => archiveMistakeEntry(entry.id),
                  "Kayıt arşivlendi."
                )
              }
            />
          ))}
        </div>
      )}

      {editing ? (
        <MistakeEntryDialog
          open
          title={
            editing.kind === "edit" ? "Kaydı düzenle" : "Deftere soru ekle"
          }
          initial={
            editing.kind === "edit"
              ? {
                  subjectId: editing.entry.subjectId,
                  topic: editing.entry.topic,
                  note: editing.entry.note,
                  status: editing.entry.status,
                }
              : editing.draft
          }
          sourceLabel={editing.kind === "new" ? editing.sourceLabel : undefined}
          subjects={subjects}
          topics={topics}
          saving={saving}
          existingPhotoPath={
            editing.kind === "edit" ? editing.entry.photoPath : null
          }
          onSave={(draft, photo) => void save(draft, photo)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
