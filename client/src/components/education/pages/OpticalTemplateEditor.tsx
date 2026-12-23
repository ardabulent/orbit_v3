import { useMemo, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EXAM_TEMPLATES } from "@/education/examNetService";
import { decodeCsv } from "@/education/importFile";
import {
  parseDat,
  startingTemplate,
  templateProblem,
  type ColumnRange,
  type OpticalTemplate,
} from "@/education/opticalDat";
import { OpticalLinePreview } from "./OpticalLinePreview";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Optik okuyucu form şablonu düzenleyicisi (4.20, 2026-12-02).
 *
 * Araştırmada görülen kalıp: birkaç sayı kutusu (numara, ad, kitapçık, ders
 * başlangıçları) + örnek dosyanın ilk satırları üzerinde canlı renkli
 * önizleme. Örnek dosya yalnız bu tarayıcıda okunur; sunucuya gitmez.
 * Şablonun tutarlılığını `templateProblem` denetler; kayıt kapısı serviste.
 */

const PREVIEW_LINES = 8;
/** Örnek dosya yalnız önizleme içindir; büyük dosyanın tamamı okunmaz. */
const SAMPLE_MAX_BYTES = 2 * 1024 * 1024;

const toInt = (value: string) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : 0;
};

function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  return (
    <div>
      <Label className="text-[10px] font-extrabold uppercase tracking-[.06em] text-slate-400">
        {label}
      </Label>
      <Input
        type="number"
        min={0}
        value={String(value)}
        onChange={event => onChange(toInt(event.target.value))}
        className="mt-1 h-9 w-24 text-[13px]"
      />
      {hint ? (
        <p className="mt-0.5 text-[10px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

function RangeFields({
  label,
  range,
  onChange,
}: {
  label: string;
  range: ColumnRange;
  onChange: (range: ColumnRange) => void;
}) {
  return (
    <div className="flex items-end gap-2">
      <NumberField
        label={`${label} başı`}
        value={range.start}
        onChange={start => onChange({ ...range, start })}
      />
      <NumberField
        label={`${label} sonu`}
        value={range.end}
        onChange={end => onChange({ ...range, end })}
      />
    </div>
  );
}

export function OpticalTemplateEditor({
  initialName,
  initialTemplate,
  saving,
  canSave,
  onSave,
  onCancel,
}: {
  initialName: string;
  initialTemplate: OpticalTemplate;
  saving: boolean;
  /** Örnek veri kipinde kayıt yok; düzenleyici yine denenebilir. */
  canSave: boolean;
  onSave: (name: string, template: OpticalTemplate) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [template, setTemplate] = useState<OpticalTemplate>(initialTemplate);
  const [sample, setSample] = useState<{
    fileName: string;
    text: string;
  } | null>(null);
  const [sampleProblem, setSampleProblem] = useState<string | null>(null);

  const problem = templateProblem(template);
  const parsed = useMemo(
    () => (sample && !problem ? parseDat(sample.text, template) : null),
    [sample, template, problem]
  );
  const previewLines = useMemo(
    () =>
      sample
        ? sample.text
            .replace(/^\uFEFF/, "")
            .split(/\r?\n/)
            .filter(line => line.trim())
            .slice(0, PREVIEW_LINES)
        : [],
    [sample]
  );

  const update = (patch: Partial<OpticalTemplate>) =>
    setTemplate(current => ({ ...current, ...patch }));

  const setSection = (
    index: number,
    patch: Partial<OpticalTemplate["sections"][number]>
  ) =>
    update({
      sections: template.sections.map((s, i) =>
        i === index ? { ...s, ...patch } : s
      ),
    });

  /** İlk dersin başından itibaren dersleri boşluksuz art arda dizer. */
  const packSections = () => {
    let start = template.sections[0]?.start ?? 1;
    update({
      sections: template.sections.map(s => {
        const placed = { ...s, start };
        start += s.questionCount;
        return placed;
      }),
    });
  };

  const readSample = async (file: File | undefined) => {
    setSampleProblem(null);
    if (!file) return;
    if (file.size > SAMPLE_MAX_BYTES) {
      setSampleProblem(
        "Örnek dosya 2 MB'tan büyük; daha küçük bir dosya seçin."
      );
      return;
    }
    try {
      const text = decodeCsv(await file.arrayBuffer());
      setSample({ fileName: file.name, text });
    } catch (error) {
      setSampleProblem(
        error instanceof Error && error.message
          ? `Dosya okunamadı: ${error.message}`
          : "Dosya okunamadı."
      );
    }
  };

  const keyRows = template.keyRows;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="text-[10px] font-extrabold uppercase tracking-[.06em] text-slate-400">
            Şablon adı
          </Label>
          <Input
            value={name}
            maxLength={80}
            placeholder="Ör. Okuyucu — TYT"
            onChange={event => setName(event.target.value)}
            className="mt-1.5 h-9 text-[13px]"
          />
        </div>
        <div>
          <Label className="text-[10px] font-extrabold uppercase tracking-[.06em] text-slate-400">
            Hazır başlangıç
          </Label>
          <ChoiceSelect
            className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-[13px]"
            defaultValue=""
            onChange={event => {
              const exam = EXAM_TEMPLATES.find(
                e => e.label === event.target.value
              );
              if (exam) setTemplate(startingTemplate(exam.sections));
              event.target.value = "";
            }}
          >
            <option value="">Bir sınav türüyle doldur…</option>
            {EXAM_TEMPLATES.map(exam => (
              <option key={exam.label} value={exam.label}>
                {exam.label}
              </option>
            ))}
          </ChoiceSelect>
          <p className="mt-0.5 text-[10px] text-slate-400">
            Dersleri ve soru sayılarını doldurur; sütunlar yaygın düzene
            göredir, önizlemeye bakıp düzeltin.
          </p>
        </div>
      </div>

      <section>
        <h4 className="text-[13px] font-extrabold text-slate-900">
          Kimlik alanları
        </h4>
        <p className="text-[11px] text-slate-500">
          Sütunlar 1'den başlar ve iki ucu dahildir (okuyucu kılavuzlarındaki
          gibi).
        </p>
        <div className="mt-3 flex flex-wrap gap-6">
          <RangeFields
            label="Numara"
            range={template.number}
            onChange={number => update({ number })}
          />
          {template.name ? (
            <RangeFields
              label="Ad"
              range={template.name}
              onChange={range => update({ name: range })}
            />
          ) : null}
          <NumberField
            label="Kitapçık sütunu"
            value={template.booklet?.start ?? 0}
            hint="0 = formda kitapçık yok"
            onChange={column =>
              update({
                booklet: column > 0 ? { start: column, end: column } : null,
              })
            }
          />
        </div>
        <label className="mt-2 flex items-center gap-2 text-[12px] text-slate-600">
          <input
            type="checkbox"
            checked={template.name !== null}
            onChange={event =>
              update({
                name: event.target.checked ? { start: 1, end: 25 } : null,
              })
            }
          />
          Dosyada ad alanı var
        </label>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[13px] font-extrabold text-slate-900">Dersler</h4>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={packSections}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              Art arda diz
            </button>
            <button
              type="button"
              onClick={() =>
                update({
                  sections: [
                    ...template.sections,
                    {
                      name: "",
                      start:
                        (template.sections.at(-1)?.start ?? 37) +
                        (template.sections.at(-1)?.questionCount ?? 0),
                      questionCount: 20,
                    },
                  ],
                })
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Ders ekle
            </button>
          </div>
        </div>
        <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {template.sections.length === 0 ? (
            <p className="p-4 text-[12px] text-slate-500">
              Henüz ders yok. Hazır başlangıçla doldurun ya da ders ekleyin.
            </p>
          ) : (
            template.sections.map((section, index) => (
              <div key={index} className="flex flex-wrap items-end gap-3 p-3">
                <div className="min-w-[10rem] flex-1">
                  <Label className="text-[10px] font-extrabold uppercase tracking-[.06em] text-slate-400">
                    Ders
                  </Label>
                  <Input
                    value={section.name}
                    onChange={event =>
                      setSection(index, { name: event.target.value })
                    }
                    className="mt-1 h-9 text-[13px]"
                  />
                </div>
                <NumberField
                  label="İlk soru sütunu"
                  value={section.start}
                  onChange={start => setSection(index, { start })}
                />
                <NumberField
                  label="Soru sayısı"
                  value={section.questionCount}
                  onChange={questionCount =>
                    setSection(index, { questionCount })
                  }
                />
                <button
                  type="button"
                  aria-label={`${section.name || "Dersi"} kaldır`}
                  onClick={() =>
                    update({
                      sections: template.sections.filter((_, i) => i !== index),
                    })
                  }
                  className="mb-0.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section>
        <h4 className="text-[13px] font-extrabold text-slate-900">
          Cevap anahtarı
        </h4>
        <div className="mt-2 space-y-2 text-[12px] text-slate-700">
          <label className="flex flex-wrap items-center gap-2">
            <input
              type="radio"
              name="anahtar"
              checked={keyRows.kind === "numberEquals"}
              onChange={() =>
                update({
                  keyRows: { kind: "numberEquals", value: "000000000" },
                })
              }
            />
            Numarası şu olan satır(lar):
            <Input
              value={keyRows.kind === "numberEquals" ? keyRows.value : ""}
              disabled={keyRows.kind !== "numberEquals"}
              onChange={event =>
                update({
                  keyRows: { kind: "numberEquals", value: event.target.value },
                })
              }
              className="h-8 w-36 font-mono text-[12px]"
            />
            <span className="text-slate-400">
              (anahtar kâğıdı öğrencilerle birlikte okutulur; her kitapçık bir
              satır)
            </span>
          </label>
          <label className="flex flex-wrap items-center gap-2">
            <input
              type="radio"
              name="anahtar"
              checked={keyRows.kind === "firstLines"}
              onChange={() =>
                update({ keyRows: { kind: "firstLines", count: 1 } })
              }
            />
            Dosyanın ilk
            <Input
              type="number"
              min={1}
              max={4}
              value={
                keyRows.kind === "firstLines" ? String(keyRows.count) : "1"
              }
              disabled={keyRows.kind !== "firstLines"}
              onChange={event =>
                update({
                  keyRows: {
                    kind: "firstLines",
                    count: toInt(event.target.value),
                  },
                })
              }
              className="h-8 w-16 text-[12px]"
            />
            satırı
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="anahtar"
              checked={keyRows.kind === "none"}
              onChange={() => update({ keyRows: { kind: "none" } })}
            />
            Dosyada yok; sonuç girerken elle yazılır
          </label>
        </div>
      </section>

      <section>
        <h4 className="text-[13px] font-extrabold text-slate-900">
          Örnek dosyayla dene
        </h4>
        <p className="text-[11px] text-slate-500">
          Okuyucunun ürettiği bir .dat ya da .txt seçin. Dosya yalnız bu
          tarayıcıda okunur, kaydedilmez.
        </p>
        <label className="mt-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-700 hover:bg-slate-50">
          <Upload className="h-4 w-4" aria-hidden />
          {sample ? sample.fileName : "Dosya seç"}
          <input
            type="file"
            accept=".dat,.txt,text/plain"
            className="sr-only"
            onChange={event => void readSample(event.target.files?.[0])}
          />
        </label>
        {sampleProblem ? (
          <p className="mt-2 text-[12px] text-rose-600">{sampleProblem}</p>
        ) : null}
        {sample ? (
          <>
            <OpticalLinePreview lines={previewLines} template={template} />
            {parsed ? (
              <div className="mt-2 rounded-xl bg-slate-50 p-3 text-[12px] text-slate-700">
                <p>
                  <strong>{parsed.rows.length}</strong> öğrenci satırı okundu.{" "}
                  {template.keyRows.kind === "none"
                    ? "Anahtar elle yazılacak."
                    : Object.keys(parsed.keys).length === 0
                      ? "Anahtar satırı bulunamadı."
                      : `Anahtar bulundu: ${Object.keys(parsed.keys)
                          .map(k => (k ? `${k} kitapçığı` : "kitapçıksız"))
                          .join(", ")}.`}
                </p>
                {parsed.notes.map(note => (
                  <p key={note} className="mt-1 text-slate-600">
                    {note}
                  </p>
                ))}
                {parsed.problems.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5 text-amber-800">
                    {parsed.problems.slice(0, 5).map(p => (
                      <li key={`${p.line}-${p.message}`}>
                        {p.line}. satır: {p.message}
                      </li>
                    ))}
                    {parsed.problems.length > 5 ? (
                      <li>… ve {parsed.problems.length - 5} uyarı daha</li>
                    ) : null}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {problem ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900">
          {problem}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          Vazgeç
        </button>
        <button
          type="button"
          disabled={!canSave || saving || problem !== null || !name.trim()}
          onClick={() => onSave(name, template)}
          className="inline-flex h-9 items-center rounded-xl bg-slate-900 px-4 text-[12px] font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Kaydediliyor…" : "Şablonu kaydet"}
        </button>
      </div>
    </div>
  );
}
