import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  Plus,
  Trash2,
  TriangleAlert,
  UploadCloud,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EXAM_TEMPLATES } from "@/education/examNetService";
import { decodeCsv } from "@/education/importFile";
import {
  parseDat,
  startingTemplate,
  templateProblem,
  usesByteColumns,
  type Mark,
  type OpticalTemplate,
} from "@/education/opticalDat";
import {
  datLines,
  detectTemplate,
  displayCells,
  keyRowsForNumber,
  type DetectSection,
} from "@/education/opticalDetect";
import {
  applyTap,
  needsTwoTaps,
  tapHint,
  type FixField,
} from "@/education/opticalTap";
import { FIELD_LEGEND, SECTION_COLORS } from "./opticalFieldColors";
import { OpticalTapLine } from "./OpticalTapLine";

/**
 * Optik okuyucu sihirbazı (2026-12-23). Kurum sahibi: "optik form şablonu
 * oluşturmayı anlamadım, çok karışık". Eski düzenleyici sütun numaralarını
 * sayı olarak istiyordu; sihirbaz önce örnek dosyayı alır, sütunları
 * `detectTemplate` ile tahmin eder ve okunmuş hâli tablo olarak gösterir.
 * Kullanıcı yalnız "doğru mu?" sorusuna bakar; yanlışsa satırın üstünde
 * dokunarak düzeltir. Sayılı düzenleyici "Gelişmiş" olarak kalır.
 *
 * Dosya yalnız bu tarayıcıda okunur, sunucuya gitmez. Kayıt kapısı
 * serviste ve RLS'te (yalnız yönetici); bu ekran kullanıcı deneyimidir.
 */

const SAMPLE_MAX_BYTES = 5 * 1024 * 1024;
const SHOWN_STUDENTS = 3;
const SHOWN_ANSWERS = 12;
const OPTION =
  "rounded-xl border px-3 py-2.5 text-left text-[13px] font-bold transition-colors";

type Step = "file" | "exam" | "result";
type Sample = { fileName: string; text: string };

const markText = (m: Mark) => (m === "" ? "·" : m === "?" ? "*" : m);

function answersPreview(marks: Mark[]): string {
  const shown = marks.slice(0, SHOWN_ANSWERS).map(markText).join("");
  return marks.length > SHOWN_ANSWERS ? `${shown}…` : shown;
}

function fieldLabel(field: FixField, template: OpticalTemplate): string {
  if (field.kind === "number") return "Numara";
  if (field.kind === "name") return "Ad";
  if (field.kind === "booklet") return "Kitapçık";
  return template.sections[field.index]?.name || `${field.index + 1}. ders`;
}

function fieldColor(field: FixField): string {
  if (field.kind === "section")
    return SECTION_COLORS[field.index % SECTION_COLORS.length];
  return FIELD_LEGEND.find(item => item.kind === field.kind)?.className ?? "";
}

export function OpticalTemplateWizard({
  presetSections,
  presetLabel,
  saving,
  canSave,
  onSave,
  onCancel,
  onAdvanced,
}: {
  /** Sınavdan gelen dersler (sonuç aktarırken); verilirse sınav türü sorulmaz. */
  presetSections?: DetectSection[];
  presetLabel?: string;
  saving: boolean;
  /** Örnek veri kipinde kayıt yok; sihirbaz yine denenebilir. */
  canSave: boolean;
  onSave: (name: string, template: OpticalTemplate) => void;
  onCancel: () => void;
  /** Sayılı düzenleyiciye geç (okuyucu kılavuzu elinde olanlar için). */
  onAdvanced?: (name: string, template: OpticalTemplate) => void;
}) {
  const [step, setStep] = useState<Step>("file");
  const [sample, setSample] = useState<Sample | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [sections, setSections] = useState<DetectSection[]>(
    presetSections ?? []
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [template, setTemplate] = useState<OpticalTemplate | null>(null);
  const [detected, setDetected] = useState<ReturnType<
    typeof detectTemplate
  > | null>(null);
  const [name, setName] = useState("");
  const [fixing, setFixing] = useState<FixField | null>(null);
  const [pendingStart, setPendingStart] = useState<number | null>(null);

  const lines = useMemo(() => (sample ? datLines(sample.text) : []), [sample]);
  const byBytes = useMemo(() => usesByteColumns(lines), [lines]);

  const runDetection = (
    text: string,
    chosen: DetectSection[],
    label: string
  ) => {
    const result = detectTemplate(text, chosen);
    setDetected(result);
    setTemplate(result.template);
    setName(current => current || (label ? `Okuyucu — ${label}` : "Okuyucu"));
    setFixing(null);
    setPendingStart(null);
    setStep("result");
  };

  const readFile = async (file: File | undefined) => {
    setReadError(null);
    if (!file) return;
    if (file.size > SAMPLE_MAX_BYTES) {
      setReadError("Dosya 5 MB'tan büyük; okuyucunun .dat dosyasını seçin.");
      return;
    }
    try {
      const text = decodeCsv(await file.arrayBuffer());
      if (datLines(text).length === 0) {
        setReadError("Dosya boş görünüyor.");
        return;
      }
      setSample({ fileName: file.name, text });
      if (presetSections && presetSections.length > 0)
        runDetection(text, presetSections, presetLabel ?? "");
      else setStep("exam");
    } catch (error) {
      setReadError(
        error instanceof Error && error.message
          ? `Dosya okunamadı: ${error.message}`
          : "Dosya okunamadı."
      );
    }
  };

  const parsed = useMemo(
    () =>
      sample && template && !templateProblem(template)
        ? parseDat(sample.text, template)
        : null,
    [sample, template]
  );
  const problem = template ? templateProblem(template) : null;
  const keyBooklets = parsed ? Object.keys(parsed.keys) : [];
  const studentIndex = detected?.firstStudentIndex ?? 0;
  const tapCells = useMemo(
    () => displayCells(lines[studentIndex] ?? "", byBytes),
    [lines, studentIndex, byBytes]
  );

  const tap = (column: number) => {
    if (!template || !fixing) return;
    const result = applyTap(template, fixing, column, { pendingStart });
    const next =
      result.done && fixing.kind === "number" && sample
        ? {
            ...result.template,
            keyRows: keyRowsForNumber(sample.text, result.template),
          }
        : result.template;
    setTemplate(next);
    setPendingStart(result.state.pendingStart);
    if (result.done) setFixing(null);
  };

  const fixFields: FixField[] = template
    ? [
        { kind: "number" },
        { kind: "name" },
        { kind: "booklet" },
        ...template.sections.map((_, index) => ({
          kind: "section" as const,
          index,
        })),
      ]
    : [];

  // ── 1. Dosya ───────────────────────────────────────────────────────
  if (step === "file")
    return (
      <div className="space-y-4">
        <StepTitle number={1} title="Okuyucunun bir dosyasını seçin" />
        <p className="max-w-xl text-[13px] text-slate-600">
          Okuyucunun herhangi bir sınavda ürettiği <strong>.dat</strong> ya da{" "}
          <strong>.txt</strong> dosyası yeter. Numaranın, adın ve cevapların
          nerede durduğunu dosyanın kendisinden çıkarırız; sizden sütun numarası
          istemeyiz. Dosya yalnız bu tarayıcıda okunur, kaydedilmez.
        </p>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center hover:border-slate-300">
          <UploadCloud className="h-7 w-7 text-slate-400" aria-hidden />
          <span className="text-[13px] font-bold text-slate-700">
            Dosya seç
          </span>
          <input
            type="file"
            accept=".dat,.txt,text/plain"
            className="sr-only"
            onChange={e => void readFile(e.target.files?.[0])}
          />
        </label>
        {readError ? (
          <p role="alert" className="text-[12px] font-bold text-rose-600">
            {readError}
          </p>
        ) : null}
        <WizardFooter>
          <button type="button" className={SECONDARY} onClick={onCancel}>
            Vazgeç
          </button>
          {onAdvanced ? (
            <button
              type="button"
              className={LINK}
              onClick={() =>
                onAdvanced(
                  name || "Okuyucu",
                  template ?? startingTemplate(EXAM_TEMPLATES[0].sections)
                )
              }
            >
              Kılavuzum var, sütunları kendim yazacağım
            </button>
          ) : null}
        </WizardFooter>
      </div>
    );

  // ── 2. Sınav türü ──────────────────────────────────────────────────
  if (step === "exam")
    return (
      <div className="space-y-4">
        <StepTitle number={2} title="Bu dosya hangi sınavın?" />
        <p className="text-[13px] text-slate-600">
          Ders ve soru sayılarını bilmemiz cevapları bulmamızı sağlar.{" "}
          <span className="text-slate-500">({sample?.fileName})</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {EXAM_TEMPLATES.map(exam => (
            <button
              key={exam.label}
              type="button"
              className={`${OPTION} border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40`}
              onClick={() => {
                setSections(exam.sections);
                setCustomOpen(false);
                if (sample)
                  runDetection(sample.text, exam.sections, exam.label);
              }}
            >
              {exam.label}
              <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                {exam.sections
                  .map(s => `${s.name} ${s.questionCount}`)
                  .join(" · ")}
              </span>
            </button>
          ))}
          <button
            type="button"
            className={`${OPTION} ${customOpen ? "border-blue-400 bg-blue-50/60" : "border-dashed border-slate-300 bg-white"} text-slate-800`}
            onClick={() => {
              setCustomOpen(true);
              if (sections.length === 0)
                setSections([{ name: "", questionCount: 20 }]);
            }}
          >
            Kendi derslerim
            <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
              Ders adlarını ve soru sayılarını yazın
            </span>
          </button>
        </div>
        {customOpen ? (
          <CustomSections
            sections={sections}
            onChange={setSections}
            onDone={() =>
              sample && runDetection(sample.text, sections, "Kendi sınavım")
            }
          />
        ) : null}
        <WizardFooter>
          <button
            type="button"
            className={SECONDARY}
            onClick={() => setStep("file")}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Başka dosya
          </button>
        </WizardFooter>
      </div>
    );

  // ── 3. Sonuç: doğru mu? ────────────────────────────────────────────
  const students = (parsed?.rows ?? []).slice(0, SHOWN_STUDENTS);
  const looksRight = detected?.confident && !problem && students.length > 0;

  return (
    <div className="space-y-4">
      <StepTitle number={presetSections ? 2 : 3} title="Doğru okuduk mu?" />

      {!template ? (
        <Notice tone="bad">
          {detected?.warnings[0] ?? "Dosya okunamadı."}{" "}
          {!presetSections
            ? "Başka bir sınav türü seçmeyi ya da başka bir dosyayı deneyin."
            : "Başka bir dosyayı deneyin."}
        </Notice>
      ) : (
        <>
          {looksRight ? (
            <Notice tone="good">
              Dosyanızı okuduk. Aşağıdaki öğrencilerin numarası, adı ve
              cevapları doğru görünüyorsa kaydedin; bir daha sorulmaz.
            </Notice>
          ) : (
            <Notice tone="warn">
              Okuduk ama emin değiliz; aşağıya bakın. Yanlış olan yeri “Bir yer
              yanlış, düzelt” ile satırın üstüne dokunarak düzeltin.
              {detected?.warnings
                .filter(w => !w.startsWith("Dosyada cevap anahtarı"))
                .map(w => (
                  <span key={w} className="mt-1 block">
                    • {w}
                  </span>
                ))}
              {problem ? <span className="mt-1 block">• {problem}</span> : null}
            </Notice>
          )}

          <ReadTable
            template={template}
            students={students}
            totalStudents={parsed?.rows.length ?? 0}
          />

          <p className="text-[12px] text-slate-600">
            <strong>Cevap anahtarı:</strong>{" "}
            {template.keyRows.kind === "none"
              ? "dosyada görülmedi; sonuç girerken ders ders yazılır."
              : keyBooklets.length > 0
                ? `dosyada bulundu${keyBooklets[0] ? ` (${keyBooklets.join(" ve ")} kitapçığı)` : ""}.`
                : "tanımlandı ama bu dosyada okunamadı; sonuç girerken yazılabilir."}
          </p>

          <div>
            <p className="mb-1 text-[11px] font-bold text-slate-500">
              İlk öğrencinin dosyadaki satırı (renkler alanları gösterir)
            </p>
            <OpticalTapLine
              cells={tapCells}
              template={template}
              pendingStart={pendingStart}
              onTap={fixing ? tap : null}
              label="İlk öğrencinin satırı"
            />
            <Legend template={template} />
          </div>

          {fixing ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
              <p className="text-[13px] font-bold text-blue-900">
                {tapHint(fixing, template, pendingStart)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {fixing.kind === "name" && template.name ? (
                  <button
                    type="button"
                    className={SECONDARY}
                    onClick={() => {
                      setTemplate({ ...template, name: null });
                      setFixing(null);
                      setPendingStart(null);
                    }}
                  >
                    Dosyada ad yok
                  </button>
                ) : null}
                {fixing.kind === "booklet" && template.booklet ? (
                  <button
                    type="button"
                    className={SECONDARY}
                    onClick={() => {
                      setTemplate({
                        ...template,
                        booklet: null,
                        keyRows:
                          template.keyRows.kind === "firstLines"
                            ? { kind: "firstLines", count: 1 }
                            : template.keyRows,
                      });
                      setFixing(null);
                    }}
                  >
                    Formda kitapçık yok
                  </button>
                ) : null}
                <button
                  type="button"
                  className={SECONDARY}
                  onClick={() => {
                    setFixing(null);
                    setPendingStart(null);
                  }}
                >
                  Vazgeç
                </button>
              </div>
            </div>
          ) : (
            <details className="group rounded-xl border border-slate-200 bg-white p-3">
              <summary className="cursor-pointer text-[13px] font-bold text-slate-800">
                Bir yer yanlış, düzelt
              </summary>
              <p className="mt-2 text-[12px] text-slate-600">
                Neyi düzelteceğinizi seçin, sonra yukarıdaki satırda ilgili yere
                dokunun.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {fixFields.map(field => (
                  <button
                    key={
                      field.kind === "section" ? `s${field.index}` : field.kind
                    }
                    type="button"
                    className={`rounded-lg px-3 py-2 text-[12px] font-bold ${fieldColor(field)}`}
                    onClick={() => {
                      setFixing(field);
                      setPendingStart(null);
                    }}
                  >
                    {fieldLabel(field, template)}
                    {needsTwoTaps(field) ? " (iki dokunuş)" : ""}
                  </button>
                ))}
              </div>
            </details>
          )}

          <div className="max-w-sm">
            <Label
              htmlFor="optical-wizard-name"
              className="text-[11px] font-bold text-slate-600"
            >
              Şablonun adı
            </Label>
            <Input
              id="optical-wizard-name"
              value={name}
              maxLength={80}
              onChange={e => setName(e.target.value)}
            />
          </div>
        </>
      )}

      <WizardFooter>
        <button
          type="button"
          className={SECONDARY}
          onClick={() => {
            setFixing(null);
            setStep(presetSections ? "file" : "exam");
          }}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden />{" "}
          {presetSections ? "Başka dosya" : "Sınav türü"}
        </button>
        {onAdvanced && template ? (
          <button
            type="button"
            className={LINK}
            onClick={() => onAdvanced(name.trim() || "Okuyucu", template)}
          >
            Gelişmiş ayarlar
          </button>
        ) : null}
        {template ? (
          <button
            type="button"
            className={PRIMARY}
            disabled={
              saving || !canSave || Boolean(problem) || !name.trim() || !!fixing
            }
            title={!canSave ? "Örnek veri kipinde kaydedilmez" : undefined}
            onClick={() => onSave(name.trim(), template)}
          >
            {saving ? "Kaydediliyor…" : "Doğru, kaydet"}
          </button>
        ) : null}
      </WizardFooter>
      {!canSave ? (
        <p className="text-[11px] text-amber-800">
          Örnek veri kipinde şablon kaydedilmez; sihirbazı deneyebilirsiniz.
        </p>
      ) : null}
    </div>
  );
}

const PRIMARY =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-[13px] font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-700 hover:bg-slate-50";
const LINK =
  "inline-flex h-10 items-center text-[12px] font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-800";

function StepTitle({ number, title }: { number: number; title: string }) {
  return (
    <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[12px] text-white">
        {number}
      </span>
      {title}
    </h3>
  );
}

function WizardFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
      {children}
    </div>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "good" | "warn" | "bad";
  children: React.ReactNode;
}) {
  const style =
    tone === "good"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : tone === "warn"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-rose-200 bg-rose-50 text-rose-800";
  const Icon = tone === "good" ? CheckCircle2 : TriangleAlert;
  return (
    <div
      role={tone === "good" ? "status" : "alert"}
      className={`flex gap-2 rounded-xl border p-3 text-[12px] ${style}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function Legend({ template }: { template: OpticalTemplate }) {
  const items = [
    ...FIELD_LEGEND.filter(item =>
      item.kind === "name"
        ? template.name
        : item.kind === "booklet"
          ? template.booklet
          : true
    ).map(item => ({ label: item.label, className: item.className })),
    ...template.sections.map((s, i) => ({
      label: s.name || `${i + 1}. ders`,
      className: SECTION_COLORS[i % SECTION_COLORS.length],
    })),
  ];
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
      {items.map(item => (
        <span
          key={item.label}
          className={`rounded px-1.5 py-0.5 ${item.className}`}
        >
          {item.label}
        </span>
      ))}
    </div>
  );
}

function ReadTable({
  template,
  students,
  totalStudents,
}: {
  template: OpticalTemplate;
  students: ReturnType<typeof parseDat>["rows"];
  totalStudents: number;
}) {
  if (students.length === 0)
    return (
      <p className="text-[12px] text-slate-500">
        Bu ayarlarla öğrenci satırı okunamadı.
      </p>
    );
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[480px] text-left text-[12px]">
          <thead className="bg-slate-50 text-[11px] text-slate-500">
            <tr>
              <th className="px-3 py-2">Numara</th>
              {template.name ? <th className="px-3 py-2">Ad</th> : null}
              {template.booklet ? (
                <th className="px-3 py-2">Kitapçık</th>
              ) : null}
              {template.sections.map((s, i) => (
                <th key={`${s.name}-${i}`} className="px-3 py-2">
                  {s.name || `${i + 1}. ders`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map(row => (
              <tr key={row.line}>
                <td className="px-3 py-2 font-mono font-bold text-slate-900">
                  {row.number || "—"}
                </td>
                {template.name ? (
                  <td className="px-3 py-2 text-slate-800">
                    {row.name || "—"}
                  </td>
                ) : null}
                {template.booklet ? (
                  <td className="px-3 py-2 font-mono">{row.booklet || "—"}</td>
                ) : null}
                {row.answers.map((marks, i) => (
                  <td key={i} className="px-3 py-2">
                    <span className="font-mono tracking-wide text-slate-800">
                      {answersPreview(marks)}
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      {marks.length} soru, {marks.filter(m => m !== "").length}{" "}
                      işaretli
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        Dosyada {totalStudents} öğrenci satırı var. “·” boş, “*” birden fazla
        işaret demek.
      </p>
    </div>
  );
}

function CustomSections({
  sections,
  onChange,
  onDone,
}: {
  sections: DetectSection[];
  onChange: (sections: DetectSection[]) => void;
  onDone: () => void;
}) {
  const valid =
    sections.length > 0 &&
    sections.every(s => s.name.trim() && s.questionCount > 0);
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
      {sections.map((s, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="flex-1">
            <Label className="text-[11px] font-bold text-slate-600">
              {i + 1}. ders
            </Label>
            <Input
              value={s.name}
              placeholder="Ör. Matematik"
              onChange={e =>
                onChange(
                  sections.map((x, j) =>
                    j === i ? { ...x, name: e.target.value } : x
                  )
                )
              }
            />
          </div>
          <div className="w-24">
            <Label className="text-[11px] font-bold text-slate-600">Soru</Label>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={String(s.questionCount)}
              onChange={e =>
                onChange(
                  sections.map((x, j) =>
                    j === i
                      ? {
                          ...x,
                          questionCount: Math.max(
                            0,
                            Number.parseInt(e.target.value, 10) || 0
                          ),
                        }
                      : x
                  )
                )
              }
            />
          </div>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600"
            aria-label={`${s.name || `${i + 1}. ders`} kaldır`}
            onClick={() => onChange(sections.filter((_, j) => j !== i))}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <button
          type="button"
          className={SECONDARY}
          onClick={() =>
            onChange([...sections, { name: "", questionCount: 20 }])
          }
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Ders ekle
        </button>
        <button
          type="button"
          className={PRIMARY}
          disabled={!valid}
          onClick={onDone}
        >
          Dosyayı oku
        </button>
      </div>
    </div>
  );
}
