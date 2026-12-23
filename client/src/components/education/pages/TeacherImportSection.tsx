import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, UploadCloud } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode, isDemoSite } from "@/auth/runtime";
import { readImportTable } from "@/education/importFile";
import { createSubject, loadSubjects } from "@/education/subjectService";
import {
  openTeacherAccounts,
  parseTeacherSheets,
  previewTeacherImport,
  suggestSubject,
  TEACHER_IMPORT_MAX_ROWS,
  TEACHER_TEMPLATE_HEADER,
  TEACHER_TEMPLATE_ROWS,
  stageTeachers,
  type TeacherFileRow,
  type TeacherImportOutcome,
  type TeacherPreview,
} from "@/education/teacherImport";
import { turkishNameKey } from "@/education/turkishSearch";
import { downloadCsv } from "@/organization/accountListService";
import { toTurkishCsv } from "@/lib/turkishCsv";
import { PendingTeachersPanel } from "./PendingTeachersPanel";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Öğretmenleri toplu ekle (K1b, 2026-12-07). Ayarlar → Veri içe aktarma'da
 * öğrenci aktarmanın altında. Dosya → ön izleme (bilinmeyen branşlar için
 * Oluştur / Atla / var olan derse eşle, aynı ad uyarısı) → öğretmenler
 * bekleyen kayıt olarak yazılır → hesaplar 10'arlı partilerle şifresiz
 * hazırlanır (kurumun ilk giriş koduyla), branşlar aynı işlemde verilir
 * (2026-12-17). Yarım kalan aktarma `PendingTeachersPanel`'de sürer.
 *
 * Yetki ve kurallar sunucuda; buradaki her denetim kullanıcı deneyimidir.
 */

/** Bilinmeyen ders için karar: "create" | "skip" | var olan dersin kimliği. */
type Decision = string;

type Step =
  | { kind: "idle"; problem?: string }
  | { kind: "busy"; text: string }
  | {
      kind: "preview";
      rows: TeacherFileRow[];
      preview: TeacherPreview;
      decisions: Record<string, Decision>;
      excluded: Set<number>;
      problem?: string;
    }
  | { kind: "saving"; done: number; total: number }
  | {
      kind: "saved";
      outcomes: TeacherImportOutcome[];
      createdSubjects: number;
      stopped: string | null;
    };

const subjectKey = (value: string) =>
  turkishNameKey(value).replace(/\s+/g, " ").trim();

const box =
  "rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[12px] text-slate-700";

export function TeacherImportSection() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const queryClient = useQueryClient();
  const subjectsQuery = useQuery({
    queryKey: ["teacher-import-subjects", organizationId],
    queryFn: () => loadSubjects(organizationId as string),
    enabled: Boolean(organizationId),
  });
  const subjects = useMemo(
    () => subjectsQuery.data?.rows ?? [],
    [subjectsQuery.data]
  );
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const fileInput = useRef<HTMLInputElement>(null);

  const downloadTemplate = () =>
    downloadCsv(
      "ogretmen-sablonu.csv",
      toTurkishCsv(TEACHER_TEMPLATE_HEADER, TEACHER_TEMPLATE_ROWS)
    );

  const readFile = async (file: File) => {
    if (!organizationId) return;
    setStep({ kind: "busy", text: "Dosya okunuyor…" });
    const read = await readImportTable(file);
    if (!read.ok) {
      setStep({ kind: "idle", problem: read.message });
      return;
    }
    const parsed = parseTeacherSheets(read.sheets);
    if (!parsed.ok) {
      setStep({ kind: "idle", problem: parsed.message });
      return;
    }
    setStep({ kind: "busy", text: "Ön izleme hazırlanıyor…" });
    try {
      const preview = await previewTeacherImport(organizationId, parsed.rows);
      const decisions: Record<string, Decision> = {};
      for (const name of preview.unknown_subjects) {
        decisions[subjectKey(name)] =
          suggestSubject(name, subjects)?.id ?? "create";
      }
      const excluded = new Set(
        preview.rows
          .filter(row => row.same_name || row.duplicate_in_file)
          .map(row => row.row)
      );
      setStep({
        kind: "preview",
        rows: parsed.rows,
        preview,
        decisions,
        excluded,
      });
    } catch (error) {
      setStep({
        kind: "idle",
        problem:
          error instanceof Error ? error.message : "Ön izleme yapılamadı.",
      });
    }
  };

  const save = async () => {
    if (step.kind !== "preview" || !organizationId) return;
    const { preview, decisions, excluded } = step;
    const chosen = preview.rows.filter(row => !excluded.has(row.row));
    // 1 · "Oluştur" denen dersler (dosyada yalnız seçilen satırlarda geçenler).
    const needed = new Map<string, string>();
    for (const row of chosen) {
      for (const name of row.unknown_subjects) {
        const k = subjectKey(name);
        if (decisions[k] === "create" && !needed.has(k)) needed.set(k, name);
      }
    }
    const createdIds = new Map<string, string>();
    try {
      for (const [k, name] of needed) {
        setStep({ kind: "busy", text: `“${name}” dersi açılıyor…` });
        const created = await createSubject({ organizationId, name });
        createdIds.set(k, created.id);
      }
    } catch (error) {
      setStep({
        ...step,
        problem:
          error instanceof Error
            ? `Ders açılamadı: ${error.message}`
            : "Ders açılamadı.",
      });
      return;
    }
    // 2 · Öğretmenler bekleyen kayıt olarak (tek çağrı; hatalı satır varsa
    //     hiçbiri yazılmaz), 3 · hesaplar 10'arlı partilerle.
    const rows = chosen.map(row => {
      const subjectIds = new Set(row.subject_ids);
      for (const name of row.unknown_subjects) {
        const k = subjectKey(name);
        const decision = decisions[k];
        if (decision === "create") {
          const id = createdIds.get(k);
          if (id) subjectIds.add(id);
        } else if (decision && decision !== "skip") {
          subjectIds.add(decision);
        }
      }
      return { fullName: row.full_name, subjectIds: [...subjectIds] };
    });
    setStep({ kind: "busy", text: "Öğretmenler kaydediliyor…" });
    let staged;
    try {
      staged = await stageTeachers(organizationId, rows);
    } catch (error) {
      setStep({
        ...step,
        problem:
          error instanceof Error ? error.message : "Öğretmenler kaydedilemedi.",
      });
      return;
    }
    const { outcomes, stopped } = await openTeacherAccounts(
      staged.map(item => ({ id: item.id, fullName: item.fullName })),
      (done, total) => setStep({ kind: "saving", done, total })
    );
    void queryClient.invalidateQueries();
    setStep({
      kind: "saved",
      outcomes,
      createdSubjects: createdIds.size,
      stopped,
    });
  };

  const fileRowOf = (rows: TeacherFileRow[], row: number) =>
    rows[row - 1]?.fileRow ?? row;

  return (
    <section className="mt-10 border-t border-slate-200 pt-8">
      <h2 className="font-display text-[18px] font-extrabold text-slate-900">
        Öğretmenleri toplu ekle
      </h2>
      <p className="mt-1 text-[11px] leading-5 text-slate-500">
        “Ad Soyad” ve “Branşlar” sütunları olan bir liste (Excel ya da CSV)
        yükleyin; branşları virgülle ayırın. Hesaplar şifresiz hazırlanır:
        öğretmen giriş numarası ve kurumun ilk giriş koduyla girip şifresini
        belirler. Tek seferde en çok {TEACHER_IMPORT_MAX_ROWS} öğretmen.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="text-[12px] font-bold">Öğretmen şablonu</span>
        </button>
      </div>

      {isDemoMode ? (
        <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600">
          Demo modunda toplu aktarım kapalıdır.
        </p>
      ) : step.kind === "idle" ? (
        <div className="mt-5">
          {organizationId ? (
            <PendingTeachersPanel organizationId={organizationId} />
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.csv,text/csv"
            className="hidden"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void readFile(file);
            }}
          />
          <button
            type="button"
            disabled={isDemoSite || !organizationId}
            title={isDemoSite ? "Demo sitesinde hesap açılmaz" : undefined}
            onClick={() => fileInput.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 px-4 py-6 text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UploadCloud className="h-6 w-6 text-blue-600" aria-hidden />
            <span className="text-[13px] font-bold">
              Öğretmen listesini seçin
            </span>
          </button>
          {step.problem ? (
            <p
              role="alert"
              className="mt-3 text-[12px] font-semibold text-rose-700"
            >
              {step.problem}
            </p>
          ) : null}
        </div>
      ) : step.kind === "busy" ? (
        <p className="mt-5 text-[12px] text-slate-600" aria-live="polite">
          {step.text}
        </p>
      ) : step.kind === "saving" ? (
        <div className="mt-5 space-y-2" aria-live="polite">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-slate-900 transition-all"
              style={{
                width: `${step.total ? Math.round((step.done / step.total) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="text-[12px] text-slate-600">
            {step.done} / {step.total} öğretmen hazırlandı; sayfayı kapatmayın.
          </p>
        </div>
      ) : step.kind === "saved" ? (
        <SavedSummary
          outcomes={step.outcomes}
          createdSubjects={step.createdSubjects}
          stopped={step.stopped}
          onAgain={() => setStep({ kind: "idle" })}
        />
      ) : (
        <PreviewStep
          step={step}
          subjects={subjects}
          fileRowOf={row => fileRowOf(step.rows, row)}
          onChange={next => setStep(next)}
          onCancel={() => setStep({ kind: "idle" })}
          onSave={() => void save()}
        />
      )}
    </section>
  );
}

function PreviewStep({
  step,
  subjects,
  fileRowOf,
  onChange,
  onCancel,
  onSave,
}: {
  step: Extract<Step, { kind: "preview" }>;
  subjects: readonly { id: string; name: string }[];
  fileRowOf: (row: number) => number;
  onChange: (next: Extract<Step, { kind: "preview" }>) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const { preview, decisions, excluded } = step;
  const chosen = preview.rows.filter(row => !excluded.has(row.row));
  const subjectName = new Map(subjects.map(s => [s.id, s.name]));
  const toggle = (row: number) => {
    const next = new Set(excluded);
    if (next.has(row)) next.delete(row);
    else next.add(row);
    onChange({ ...step, excluded: next });
  };

  return (
    <div className="mt-5 space-y-4">
      <p className="text-[13px] text-slate-800">
        <strong>{preview.rows.length}</strong> öğretmen okundu
        {preview.errors.length
          ? `, ${preview.errors.length} satırda hata var (aktarılmaz)`
          : ""}
        .
      </p>

      {preview.errors.length ? (
        <ul className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-900">
          {preview.errors.map(error => (
            <li key={`${error.row}-${error.field}`}>
              {fileRowOf(error.row)}. satır: {error.message}
            </li>
          ))}
        </ul>
      ) : null}

      {preview.unknown_subjects.length ? (
        <div className={box}>
          <p className="font-bold text-slate-800">Kurumda olmayan branşlar</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Her biri için yeni ders açılsın mı, var olan bir derse mi eşlensin,
            yoksa atlansın mı seçin.
          </p>
          <ul className="mt-2 space-y-2">
            {preview.unknown_subjects.map(name => {
              const k = subjectKey(name);
              const suggestion = suggestSubject(name, subjects);
              return (
                <li
                  key={k}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="min-w-0 font-semibold text-slate-800">
                    {name}
                  </span>
                  <ChoiceSelect
                    aria-label={`${name} için karar`}
                    value={decisions[k] ?? "create"}
                    onChange={event =>
                      onChange({
                        ...step,
                        decisions: { ...decisions, [k]: event.target.value },
                      })
                    }
                    className="h-8 max-w-full rounded-md border border-input bg-background px-2 text-[12px]"
                  >
                    {suggestion ? (
                      <option value={suggestion.id}>
                        {suggestion.name} (bunu mu demek istediniz?)
                      </option>
                    ) : null}
                    <option value="create">Yeni ders olarak aç: {name}</option>
                    <option value="skip">Atla</option>
                    {subjects
                      .filter(s => s.id !== suggestion?.id)
                      .map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} dersine eşle
                        </option>
                      ))}
                  </ChoiceSelect>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {preview.rows.map(row => {
          const names = [
            ...row.subject_ids.map(id => subjectName.get(id) ?? "?"),
            ...row.unknown_subjects.map(name => {
              const decision = decisions[subjectKey(name)];
              return decision === "skip"
                ? null
                : decision === "create"
                  ? `${name} (yeni)`
                  : (subjectName.get(decision) ?? name);
            }),
          ].filter(Boolean);
          return (
            <li key={row.row}>
              <label className="flex cursor-pointer items-start gap-3 px-3 py-2 text-[13px]">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!excluded.has(row.row)}
                  onChange={() => toggle(row.row)}
                />
                <span className="min-w-0">
                  <span className="font-semibold text-slate-800">
                    {row.full_name}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {names.length ? names.join(", ") : "Branş yok"}
                  </span>
                  {row.same_name ? (
                    <span className="block text-[11px] font-semibold text-amber-700">
                      Kurumda aynı adlı bir öğretmen var; işaretlerseniz ayrı
                      bir hesap açılır.
                    </span>
                  ) : row.duplicate_in_file ? (
                    <span className="block text-[11px] font-semibold text-amber-700">
                      Bu ad dosyada birden fazla geçiyor.
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {step.problem ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {step.problem}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-muted"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={chosen.length === 0}
          className="inline-flex h-9 items-center rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {chosen.length} öğretmenin hesabını hazırla
        </button>
      </div>
    </div>
  );
}

function SavedSummary({
  outcomes,
  createdSubjects,
  stopped,
  onAgain,
}: {
  outcomes: TeacherImportOutcome[];
  createdSubjects: number;
  stopped: string | null;
  onAgain: () => void;
}) {
  const created = outcomes.filter(o => o.loginNumber);
  const failed = outcomes.filter(o => !o.loginNumber);
  return (
    <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-[13px] text-emerald-950">
      <p className="flex items-center gap-2 font-bold">
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        {created.length} öğretmenin hesabı hazırlandı
        {createdSubjects ? `, ${createdSubjects} yeni ders açıldı` : ""}.
      </p>
      <p className="mt-1 text-[12px]">
        Dağıtılacak öğretmen listesini Ayarlar → Hesaplar'dan indirin: numaralar
        ve kurumun ilk giriş kodu orada.
      </p>
      {failed.length ? (
        <ul role="alert" className="mt-3 text-[12px] text-rose-900">
          {failed.map((o, i) => (
            <li key={`${o.fullName}-${i}`}>
              {o.fullName} — {o.error ?? "açılamadı"}
            </li>
          ))}
        </ul>
      ) : null}
      {stopped ? (
        <p role="alert" className="mt-3 text-[12px] text-amber-900">
          {stopped} Hesabı açılmayan öğretmenler kaydedildi; bu bölümdeki “Devam
          et” ile sürdürebilirsiniz.
        </p>
      ) : null}
      <button
        type="button"
        onClick={onAgain}
        className="mt-4 inline-flex h-9 items-center rounded-lg border border-emerald-300 bg-white px-4 text-[12px] font-bold text-emerald-900 hover:bg-emerald-100"
      >
        Başka liste yükle
      </button>
    </div>
  );
}
