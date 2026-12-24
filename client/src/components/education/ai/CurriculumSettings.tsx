import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Plus } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { Button } from "@/components/ui/button";
import {
  archiveCustomTopic,
  CURRICULUM_EXAMS,
  curriculumChanges,
  curriculumKey,
  type CurriculumExam,
  type CurriculumTerm,
  type CurriculumTopic,
  loadCurriculum,
  saveCurriculumSettings,
  saveCustomTopic,
} from "@/education/curriculumService";
import { CustomTopicForm } from "./CustomTopicForm";

type Edit = { inScope: boolean; term: CurriculumTerm };

const select =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800";

/**
 * Müfredat ve kapsam (yalnız yönetici, 2026-12-24). Ulusal konu listesi
 * hazır gelir; yönetici okutmadığı konuyu kapsam dışı yapar, dönem verir,
 * kuruma özel konu ekler. Soru havuzu yalnız kapsamdaki konulardan soru
 * üretir (PR C). Yetki sunucuda; düğmeleri gizlemek deneyimdir.
 */
export function CurriculumSettings() {
  const { identity } = useAuth();
  const membership = identity?.membership ?? null;
  const organizationId = membership?.organizationId ?? "";
  const isAdmin = membership?.role === "admin";
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: curriculumKey(organizationId),
    queryFn: () => loadCurriculum(organizationId),
    enabled: !isDemoMode && isAdmin && organizationId !== "",
    staleTime: 5 * 60 * 1000,
  });

  const [exam, setExam] = useState<CurriculumExam>("TYT");
  const [subject, setSubject] = useState("");
  const [edits, setEdits] = useState<Map<string, Edit>>(new Map());
  const [adding, setAdding] = useState(false);

  const topics = useMemo(
    () => (list.data ?? []).filter(row => row.retiredYear === null),
    [list.data]
  );
  const subjects = useMemo(
    () => [
      ...new Set(
        topics.filter(row => row.exam === exam).map(row => row.subject)
      ),
    ],
    [topics, exam]
  );
  const activeSubject = subjects.includes(subject)
    ? subject
    : (subjects[0] ?? "");
  const visible = topics.filter(
    row => row.exam === exam && row.subject === activeSubject
  );
  const units = [...new Set(visible.map(row => row.unit))];

  const current = (row: CurriculumTopic): Edit =>
    edits.get(row.key) ?? { inScope: row.inScope, term: row.term };
  const changes = curriculumChanges(topics, edits);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: curriculumKey(organizationId) });

  const save = useMutation({
    mutationFn: () => saveCurriculumSettings(organizationId, changes),
    onSuccess: async () => {
      setEdits(new Map());
      await refresh();
    },
  });
  const addTopic = useMutation({
    mutationFn: (input: Parameters<typeof saveCustomTopic>[1]) =>
      saveCustomTopic(organizationId, input),
    onSuccess: async () => {
      setAdding(false);
      await refresh();
    },
  });
  const archive = useMutation({
    mutationFn: archiveCustomTopic,
    onSuccess: refresh,
  });

  if (!isAdmin || isDemoMode) return null;

  function setEdit(row: CurriculumTopic, next: Partial<Edit>) {
    setEdits(previous => {
      const copy = new Map(previous);
      copy.set(row.key, { ...current(row), ...next });
      return copy;
    });
  }

  function setSubjectScope(inScope: boolean) {
    setEdits(previous => {
      const copy = new Map(previous);
      for (const row of visible) {
        if (row.isCustom) continue;
        copy.set(row.key, { ...current(row), inScope });
      }
      return copy;
    });
  }

  const outOfScope = topics.filter(
    row => !row.isCustom && !current(row).inScope
  ).length;

  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-[12px] text-slate-600">
        YKS (TYT, AYT) ve LGS konuları hazır gelir. Kurumunuzda okutulmayan
        konuyu kapsam dışı yapın, dönem verin ya da kuruma özel konu ekleyin.
        Yapay zekâ soruları yalnız kapsamdaki konulardan hazırlar.
      </p>

      {list.isLoading ? (
        <p className="text-[12px] text-slate-500">Yükleniyor…</p>
      ) : list.isError ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {list.error.message}
        </p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-[11px] font-bold text-slate-500">
              Sınav
              <ChoiceSelect
                value={exam}
                onChange={event =>
                  setExam(event.target.value as CurriculumExam)
                }
                className={select}
              >
                {CURRICULUM_EXAMS.filter(([value]) =>
                  topics.some(row => row.exam === value)
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </ChoiceSelect>
            </label>
            <label className="grid gap-1 text-[11px] font-bold text-slate-500">
              Ders
              <ChoiceSelect
                value={activeSubject}
                onChange={event => setSubject(event.target.value)}
                className={select}
              >
                {subjects.map(name => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </ChoiceSelect>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <button
              type="button"
              onClick={() => setSubjectScope(true)}
              className="h-8 rounded-lg border border-slate-200 px-2.5 font-bold text-slate-700 hover:bg-slate-50"
            >
              Dersin tümü kapsamda
            </button>
            <button
              type="button"
              onClick={() => setSubjectScope(false)}
              className="h-8 rounded-lg border border-slate-200 px-2.5 font-bold text-slate-700 hover:bg-slate-50"
            >
              Dersin tümü kapsam dışı
            </button>
            <span className="text-slate-500">
              Kurumda kapsam dışı: {outOfScope} konu
            </span>
          </div>

          <div className="grid gap-3">
            {units.map(unit => (
              <fieldset
                key={unit}
                className="grid gap-1 rounded-xl border border-slate-100 p-2"
              >
                <legend className="px-1 text-[12px] font-extrabold text-slate-900">
                  {unit}
                </legend>
                {visible
                  .filter(row => row.unit === unit)
                  .map(row => {
                    const value = current(row);
                    return (
                      <div
                        key={row.key}
                        className="flex flex-wrap items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-50"
                      >
                        <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-slate-800">
                          <input
                            type="checkbox"
                            checked={value.inScope}
                            disabled={row.isCustom}
                            onChange={event =>
                              setEdit(row, { inScope: event.target.checked })
                            }
                            className="size-4 shrink-0"
                          />
                          <span
                            className={
                              value.inScope ? "" : "text-slate-400 line-through"
                            }
                          >
                            {row.topic}
                          </span>
                          {row.isCustom ? (
                            <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                              Kuruma özel
                            </span>
                          ) : null}
                        </label>
                        <ChoiceSelect
                          aria-label={`${row.topic} dönemi`}
                          value={value.term === null ? "" : String(value.term)}
                          disabled={row.isCustom}
                          onChange={event =>
                            setEdit(row, {
                              term:
                                event.target.value === ""
                                  ? null
                                  : (Number(event.target.value) as 1 | 2),
                            })
                          }
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700"
                        >
                          <option value="">Dönemsiz</option>
                          <option value="1">1. dönem</option>
                          <option value="2">2. dönem</option>
                        </ChoiceSelect>
                        {row.isCustom ? (
                          <button
                            type="button"
                            aria-label={`${row.topic} konusunu arşivle`}
                            onClick={() => archive.mutate(row.key)}
                            disabled={archive.isPending}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                          >
                            <Archive className="size-3.5" aria-hidden />
                            Arşivle
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
              </fieldset>
            ))}
          </div>

          {adding ? (
            <CustomTopicForm
              defaultExam={exam}
              defaultSubject={activeSubject}
              pending={addTopic.isPending}
              error={addTopic.isError ? addTopic.error.message : null}
              onSubmit={input => addTopic.mutate({ id: null, ...input })}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="size-4" aria-hidden />
              Kuruma özel konu ekle
            </button>
          )}

          {archive.isError ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {archive.error.message}
            </p>
          ) : null}

          <div className="sticky bottom-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm">
            <span className="flex-1 text-[12px] text-slate-600">
              {changes.length === 0
                ? "Kaydedilmemiş değişiklik yok."
                : `${changes.length} konu değişti.`}
            </span>
            {changes.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEdits(new Map())}
              >
                Geri al
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={changes.length === 0 || save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
          {save.isError ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {save.error.message}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
