import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ScanLine, UploadCloud } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import type { ExamSection } from "@/education/examNetService";
import {
  educationKeys,
  useOpticalTemplates,
  useStudents,
} from "@/education/educationQueries";
import { saveOpticalTemplate } from "@/education/opticalTemplateService";
import type { OpticalTemplate } from "@/education/opticalDat";
import { decodeCsv } from "@/education/importFile";
import type { NetCell, NetImportStudent } from "@/education/netImport";
import {
  OPTICAL_RULES,
  parseDat,
  scoreRows,
  type ParsedDat,
} from "@/education/opticalDat";
import {
  buildOpticalImport,
  duplicateGroups,
  guessSectionMap,
  keepChosenRows,
  keysFromText,
  unresolvedDuplicates,
  type AnswerSheetPayload,
  type SectionMap,
} from "@/education/opticalImport";
import { NetImportSkipped } from "./NetImportSkipped";
import { OpticalTemplateWizard } from "./OpticalTemplateWizard";
import { ChoiceSelect } from "@/components/ChoiceSelect";

const SELECT =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] outline-none focus:border-blue-500";
/** Okuyucu dosyaları küçük olur; büyük dosya yanlış dosyadır. */
const DAT_MAX_BYTES = 5 * 1024 * 1024;

type Loaded = { fileName: string; text: string };

/**
 * Optik okuyucunun .dat dosyasından sonuç aktarma (ana plan 4.20, 2. parça).
 *
 * Şablon seç → dosya seç → ders eşlemesi, gerekirse elle anahtar, aynı
 * numaralı satırlarda seçim → özet → net tablosuna aktar. Kayıt yapmaz:
 * hücreler tabloya dolar, kullanıcı bakıp "Netleri kaydet"e basar. Dosya
 * yalnız bu tarayıcıda okunur, sunucuya gönderilmez.
 */
export function OpticalImportDialog({
  open,
  onOpenChange,
  sections,
  students,
  absentStudentIds,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: ExamSection[];
  students: NetImportStudent[];
  absentStudentIds: Set<string>;
  onApply: (
    cells: Record<string, NetCell>,
    studentCount: number,
    answers: AnswerSheetPayload
  ) => void;
}) {
  const { identity } = useAuth();
  const isAdmin = identity?.membership?.role === "admin";
  const organizationId = identity?.membership?.organizationId;
  const queryClient = useQueryClient();
  // Şablon yoksa yönetici okuyucuyu burada, sınavın dersleriyle tanıtır
  // (optik sihirbaz, 2026-12-23); Ayarlar'a gidip dönmek gerekmez.
  const [wizardOpen, setWizardOpen] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const saveFromWizard = async (name: string, template: OpticalTemplate) => {
    if (!organizationId) return;
    setSavingTemplate(true);
    try {
      await saveOpticalTemplate({ organizationId, id: null, name, template });
      await queryClient.invalidateQueries({
        queryKey: educationKeys.opticalTemplates(organizationId),
      });
      toast.success("Okuyucu tanıtıldı. Şimdi sonuç dosyasını seçin.");
      setWizardOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Şablon kaydedilemedi."
      );
    } finally {
      setSavingTemplate(false);
    }
  };
  const templatesQuery = useOpticalTemplates({ enabled: open });
  const visibleStudents = useStudents({ enabled: open });
  const templates = useMemo(
    () => (templatesQuery.data ?? []).filter(t => t.template !== null),
    [templatesQuery.data]
  );

  const [templateId, setTemplateId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [sectionMap, setSectionMap] = useState<SectionMap | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [keyTexts, setKeyTexts] = useState<Record<string, string[]>>({});

  const selected =
    templates.find(t => t.id === templateId) ?? templates[0] ?? null;
  const template = selected?.template ?? null;

  const parsed: ParsedDat | null = useMemo(
    () => (loaded && template ? parseDat(loaded.text, template) : null),
    [loaded, template]
  );
  const fileHasKeys = parsed ? Object.keys(parsed.keys).length > 0 : false;
  const booklets = template?.booklet ? ["A", "B"] : [""];
  const keys = useMemo(
    () =>
      parsed && template
        ? fileHasKeys
          ? parsed.keys
          : keysFromText(template, keyTexts)
        : {},
    [parsed, template, fileHasKeys, keyTexts]
  );
  const map = useMemo(
    () =>
      sectionMap ??
      (template ? guessSectionMap(template.sections, sections) : []),
    [sectionMap, template, sections]
  );
  const pendingDuplicates = parsed
    ? unresolvedDuplicates(parsed.rows, chosen)
    : [];

  const otherStudents = useMemo(
    () =>
      (visibleStudents.data?.rows ?? []).map(s => ({
        code: s.code,
        name: s.name,
        group: s.group,
      })),
    [visibleStudents.data]
  );

  const summary = useMemo(() => {
    if (!parsed || !template || pendingDuplicates.length > 0) return null;
    if (Object.keys(keys).length === 0) return null;
    return buildOpticalImport({
      scored: scoreRows(keepChosenRows(parsed.rows, chosen), keys),
      keys,
      template,
      sectionMap: map,
      examSections: sections,
      students,
      absentStudentIds,
      otherStudents,
    });
  }, [
    parsed,
    template,
    pendingDuplicates.length,
    keys,
    chosen,
    map,
    sections,
    students,
    absentStudentIds,
    otherStudents,
  ]);

  const reset = () => {
    setLoaded(null);
    setReadError(null);
    setSectionMap(null);
    setChosen({});
    setKeyTexts({});
  };
  const close = (next: boolean) => {
    if (!next) {
      reset();
      setTemplateId(null);
      setWizardOpen(false);
    }
    onOpenChange(next);
  };

  const handleFile = async (file: File | undefined) => {
    setReadError(null);
    if (!file) return;
    if (file.size > DAT_MAX_BYTES) {
      setReadError("Dosya 5 MB'tan büyük; okuyucunun .dat dosyasını seçin.");
      return;
    }
    try {
      setLoaded({
        fileName: file.name,
        text: decodeCsv(await file.arrayBuffer()),
      });
    } catch (error) {
      setReadError(
        error instanceof Error && error.message
          ? `Dosya okunamadı: ${error.message}`
          : "Dosya okunamadı."
      );
    }
  };

  const tooLong = template
    ? template.sections
        .map((s, i) => {
          const target = sections.find(x => x.id === map[i]);
          return target && s.questionCount > target.questionCount
            ? `${s.name}: şablonda ${s.questionCount}, sınavda ${target.questionCount} soru`
            : null;
        })
        .filter(Boolean)
    : [];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>Optik okuyucu dosyasından aktar</DialogTitle>
          <DialogDescription>
            Okuyucunun .dat ya da .txt dosyası, kurumun form şablonuyla okunur
            ve cevap anahtarıyla değerlendirilir. Öğrenciler{" "}
            <strong>öğrenci numarasıyla</strong> eşleşir. Sonuçlar önce tabloya
            dolar; kontrol edip “Netleri kaydet”e basınca kaydedilir. Dosya
            yalnız bu tarayıcıda okunur.
          </DialogDescription>
        </DialogHeader>

        {templatesQuery.isLoading ? (
          <p className="text-[12px] text-slate-500">Şablonlar yükleniyor…</p>
        ) : templatesQuery.isError ? (
          <p role="alert" className="text-[12px] font-bold text-red-700">
            {templatesQuery.error.message || "Şablonlar yüklenemedi."}
          </p>
        ) : templates.length === 0 && wizardOpen ? (
          <OpticalTemplateWizard
            presetSections={
              sections.length > 0
                ? sections.map(s => ({
                    name: s.name,
                    questionCount: s.questionCount,
                  }))
                : undefined
            }
            saving={savingTemplate}
            canSave={!isDemoMode}
            onSave={(name, template) => void saveFromWizard(name, template)}
            onCancel={() => setWizardOpen(false)}
          />
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 p-6 text-center text-[12px] text-slate-600">
            <ScanLine className="h-6 w-6 text-slate-400" aria-hidden />
            Okuyucunuz henüz tanıtılmamış.
            {isAdmin ? (
              <>
                <span className="text-slate-500">
                  Bir kez yapılır: okuyucunun bir dosyasını seçersiniz, numarayı
                  ve cevapları biz buluruz.
                </span>
                <button
                  type="button"
                  className="mt-1 inline-flex h-10 items-center rounded-lg bg-blue-600 px-4 text-[13px] font-bold text-white hover:bg-blue-700"
                  onClick={() => setWizardOpen(true)}
                >
                  Okuyucuyu şimdi tanıt
                </button>
              </>
            ) : (
              <span className="text-slate-500">
                Kurum yöneticinizden Ayarlar → Optik Okuyucu'da okuyucuyu
                tanıtmasını isteyin.
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <label className="block text-[11px] font-bold text-slate-600">
              Form şablonu
              <ChoiceSelect
                className={`${SELECT} mt-1`}
                value={selected?.id ?? ""}
                onChange={e => {
                  setTemplateId(e.target.value);
                  setSectionMap(null);
                  setChosen({});
                  setKeyTexts({});
                }}
              >
                {templates.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </ChoiceSelect>
            </label>

            {!loaded ? (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center hover:border-slate-300">
                <UploadCloud className="h-7 w-7 text-slate-400" aria-hidden />
                <span className="text-[13px] font-bold text-slate-700">
                  .dat ya da .txt dosyasını seçin
                </span>
                <input
                  type="file"
                  accept=".dat,.txt,text/plain"
                  className="sr-only"
                  onChange={e => void handleFile(e.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-[12px] text-slate-700">
                <ScanLine
                  className="h-4 w-4 shrink-0 text-blue-600"
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate font-bold">
                  {loaded.fileName}
                </span>
                <button
                  type="button"
                  onClick={reset}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Başka dosya
                </button>
              </div>
            )}
            {readError ? (
              <p role="alert" className="text-[12px] font-bold text-red-700">
                {readError}
              </p>
            ) : null}

            {parsed && template ? (
              <>
                <div className="rounded-xl border border-slate-200">
                  <div className="grid grid-cols-[1fr_1fr] gap-2 border-b border-slate-100 bg-slate-50/60 px-3 py-2 text-[11px] font-bold text-slate-500">
                    <span>Dosyadaki ders</span>
                    <span>Sınavdaki ders</span>
                  </div>
                  {template.sections.map((section, index) => (
                    <div
                      key={`${section.name}-${index}`}
                      className="grid grid-cols-[1fr_1fr] items-center gap-2 border-b border-slate-50 px-3 py-2 last:border-0"
                    >
                      <span className="text-[12px] font-bold text-slate-800">
                        {section.name}
                        <span className="block text-[10px] font-medium text-slate-400">
                          {section.questionCount} soru
                        </span>
                      </span>
                      <ChoiceSelect
                        aria-label={`${section.name} hangi derse yazılsın`}
                        className={SELECT}
                        value={map[index] ?? ""}
                        onChange={e => {
                          const next = [...map];
                          next[index] = e.target.value || null;
                          setSectionMap(next);
                        }}
                      >
                        <option value="">— aktarılmasın —</option>
                        {sections.map(exam => (
                          <option key={exam.id} value={exam.id}>
                            {exam.name} ({exam.questionCount} soru)
                          </option>
                        ))}
                      </ChoiceSelect>
                    </div>
                  ))}
                </div>
                {tooLong.length > 0 ? (
                  <p className="text-[11px] font-bold text-amber-800">
                    Soru sayısı tutmuyor — {tooLong.join("; ")}. Doğru + yanlış
                    sınavdaki soru sayısını aşan öğrenci o derste aktarılmaz.
                  </p>
                ) : null}

                {!fileHasKeys ? (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                    <p className="text-[12px] font-bold text-amber-900">
                      Dosyada cevap anahtarı bulunamadı; ders ders yazın.
                    </p>
                    <p className="text-[11px] text-amber-800">
                      Her soru bir harf (A–E). Boş bırakılan ya da "-" yazılan
                      soru iptal sayılır.
                      {template.booklet
                        ? " B kitapçığı yoksa boş bırakın."
                        : ""}
                    </p>
                    {booklets.map(booklet => (
                      <div key={booklet || "tek"} className="space-y-1.5">
                        {booklet ? (
                          <p className="text-[11px] font-extrabold text-slate-700">
                            {booklet} kitapçığı
                          </p>
                        ) : null}
                        {template.sections.map((section, index) => (
                          <label
                            key={index}
                            className="grid grid-cols-[8rem_1fr] items-center gap-2 text-[11px] text-slate-600"
                          >
                            {section.name}
                            <input
                              value={keyTexts[booklet]?.[index] ?? ""}
                              placeholder={`${section.questionCount} harf`}
                              onChange={e => {
                                const value =
                                  e.target.value.toLocaleUpperCase("tr");
                                setKeyTexts(current => {
                                  const list = [
                                    ...(current[booklet] ??
                                      template.sections.map(() => "")),
                                  ];
                                  list[index] = value;
                                  return { ...current, [booklet]: list };
                                });
                              }}
                              className="h-8 rounded-md border border-slate-200 bg-white px-2 font-mono text-[12px] tracking-wider"
                            />
                          </label>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : null}

                {duplicateGroups(parsed.rows).length > 0 ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <p className="text-[12px] font-bold text-slate-800">
                      Aynı numara birden çok satırda — hangisi alınsın?
                    </p>
                    {duplicateGroups(parsed.rows).map(group => (
                      <fieldset key={group[0].number} className="text-[12px]">
                        <legend className="font-mono text-[11px] text-slate-500">
                          {group[0].number}
                        </legend>
                        {group.map(row => (
                          <label
                            key={row.line}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="radio"
                              name={`dup-${group[0].number}`}
                              checked={chosen[group[0].number] === row.line}
                              onChange={() =>
                                setChosen(c => ({
                                  ...c,
                                  [group[0].number]: row.line,
                                }))
                              }
                            />
                            {row.line}. satır{row.name ? ` · ${row.name}` : ""}
                            {row.booklet ? ` · ${row.booklet} kitapçığı` : ""}
                          </label>
                        ))}
                      </fieldset>
                    ))}
                  </div>
                ) : null}

                {parsed.notes.map(note => (
                  <p key={note} className="text-[11px] text-slate-600">
                    {note}
                  </p>
                ))}

                {parsed.problems.length > 0 ? (
                  <details>
                    <summary className="cursor-pointer text-[12px] font-bold text-amber-800">
                      Dosyada {parsed.problems.length} uyarı
                    </summary>
                    <ul className="mt-1 list-disc pl-5 text-[11px] text-slate-600">
                      {parsed.problems.slice(0, 20).map((p, i) => (
                        <li key={`${p.line}-${i}`}>
                          {p.line}. satır: {p.message}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}

                {summary ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-[12px] text-slate-700">
                    <p>
                      <strong>{summary.matchedStudents}</strong> öğrencinin
                      sonucu tabloya aktarılacak.
                      {summary.invalidMarks > 0
                        ? ` ${summary.invalidMarks} çift işaretli ya da okunamayan soru yanlış sayıldı.`
                        : ""}
                      {summary.cancelledQuestions > 0
                        ? ` ${summary.cancelledQuestions} iptal soru herkese doğru sayıldı.`
                        : ""}
                    </p>
                    {summary.unmappedSections.length > 0 ? (
                      <p className="text-amber-800">
                        Aktarılmayacak dersler:{" "}
                        {summary.unmappedSections.join(", ")}.
                      </p>
                    ) : null}
                    {summary.unscored.length > 0 ? (
                      <details open>
                        <summary className="cursor-pointer font-bold text-amber-800">
                          {summary.unscored.length} satır değerlendirilemedi —
                          atlanacak
                        </summary>
                        <ul className="mt-1 list-disc pl-5 text-[11px]">
                          {summary.unscored.slice(0, 20).map(row => (
                            <li key={row.line}>
                              {row.line}. satır: {row.number}
                              {row.name ? ` (${row.name})` : ""} — {row.problem}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                    <NetImportSkipped result={summary} isAdmin={isAdmin} />
                  </div>
                ) : pendingDuplicates.length > 0 ? (
                  <p className="text-[12px] font-bold text-amber-800">
                    Aynı numaralı satırlardan birini seçin.
                  </p>
                ) : Object.keys(keys).length === 0 ? (
                  <p className="text-[12px] font-bold text-amber-800">
                    Cevap anahtarını yazın.
                  </p>
                ) : null}

                <ul className="space-y-0.5 text-[10px] text-slate-400">
                  {OPTICAL_RULES.map(rule => (
                    <li key={rule}>• {rule}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={() => close(false)}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-[12px] font-bold text-slate-700 hover:bg-slate-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={!summary || summary.matchedStudents === 0}
            onClick={() => {
              if (!summary) return;
              onApply(
                summary.cells,
                summary.matchedStudents,
                summary.answerSheets
              );
              close(false);
            }}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-[12px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Tabloya aktar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
