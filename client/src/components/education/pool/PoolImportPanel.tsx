import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { readImportTable } from "@/education/importFile";
import { curriculumKey, loadCurriculum } from "@/education/curriculumService";
import {
  downloadPoolTemplate,
  importPoolQuestions,
  parsePoolSheets,
  POOL_IMPORT_LIMIT,
  type PoolImportResult,
  type PoolImportRow,
} from "@/education/questionPoolAdminService";

/**
 * Excel ile toplu soru ekleme (2026-12-24, kurum sahibi: "Excel şablonu").
 *
 * Akış: şablonu indir → doldur → yükle → ön izleme (satır hataları) →
 * hata yoksa "Ekle". Dosya tarayıcıda okunur; sunucuya yalnız satırlar gider.
 * Eklenen sorular onay bekler; yönetici onaylayınca öğrencilere açılır.
 */

type Step =
  | { kind: "idle"; problem?: string }
  | { kind: "busy"; text: string }
  | { kind: "preview"; rows: PoolImportRow[]; result: PoolImportResult };

export function PoolImportPanel({
  organizationId,
  onDone,
}: {
  organizationId: string;
  onDone: (count: number) => void;
}) {
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const topics = useQuery({
    queryKey: curriculumKey(organizationId),
    queryFn: () => loadCurriculum(organizationId),
    enabled: organizationId !== "",
  });

  const readFile = async (file: File) => {
    setStep({ kind: "busy", text: "Dosya okunuyor…" });
    const read = await readImportTable(file);
    if (!read.ok) {
      setStep({ kind: "idle", problem: read.message });
      return;
    }
    const parsed = parsePoolSheets(read.sheets);
    if (!parsed.ok) {
      setStep({ kind: "idle", problem: parsed.message });
      return;
    }
    setStep({ kind: "busy", text: "Sorular denetleniyor…" });
    try {
      const result = await importPoolQuestions(
        organizationId,
        parsed.rows,
        true
      );
      setStep({ kind: "preview", rows: parsed.rows, result });
    } catch (error) {
      setStep({
        kind: "idle",
        problem:
          error instanceof Error ? error.message : "Sorular denetlenemedi.",
      });
    }
  };

  const save = async () => {
    if (step.kind !== "preview") return;
    const rows = step.rows;
    setStep({ kind: "busy", text: "Sorular ekleniyor…" });
    try {
      const result = await importPoolQuestions(organizationId, rows, false);
      if (result.errors.length > 0) {
        setStep({ kind: "preview", rows, result });
        return;
      }
      onDone(result.added);
    } catch (error) {
      setStep({
        kind: "idle",
        problem: error instanceof Error ? error.message : "Sorular eklenemedi.",
      });
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-slate-900">Excel ile soru ekle</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12px] text-slate-600">
        <li>
          Şablonu indirin. İkinci sayfada kurumunuzun kapsamdaki konuları ve
          kodları var.
        </li>
        <li>
          Her satıra bir soru yazın: konu (kod ya da konu adı), seviye (Kolay,
          Orta, Zor), soru, A–E seçenekleri, doğru cevap harfi, isterseniz
          çözüm. Bir seferde en çok {POOL_IMPORT_LIMIT} soru.
        </li>
        <li>
          Dosyayı yükleyin. Hatalı satır varsa gösterilir; hiçbir soru eklenmez.
          Düzeltip yeniden yükleyin.
        </li>
        <li>
          Eklenen sorular onay bekler; onayladığınızda öğrencilere açılır.
        </li>
      </ol>
      <p className="mt-2 text-[11px] text-slate-500">
        Sorulara öğrenci adı ya da kişisel bilgi yazmayın.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!topics.data}
          onClick={() => topics.data && downloadPoolTemplate(topics.data)}
        >
          Şablonu indir (.xlsx)
        </Button>
        <label className="inline-flex h-8 cursor-pointer items-center rounded-md bg-slate-900 px-3 text-[12px] font-semibold text-white hover:bg-slate-800 focus-within:ring-2 focus-within:ring-slate-400">
          Dosya seç
          <input
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            disabled={step.kind === "busy"}
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void readFile(file);
            }}
          />
        </label>
      </div>
      {topics.isError ? (
        <p role="alert" className="mt-2 text-[12px] text-rose-600">
          Konu listesi okunamadı; şablon indirilemiyor.
        </p>
      ) : null}

      {step.kind === "busy" ? (
        <p className="mt-3 text-[12px] text-slate-500">{step.text}</p>
      ) : null}
      {step.kind === "idle" && step.problem ? (
        <p role="alert" className="mt-3 text-[12px] text-rose-600">
          {step.problem}
        </p>
      ) : null}

      {step.kind === "preview" ? (
        <div className="mt-3 grid gap-2">
          {step.result.errors.length > 0 ? (
            <>
              <p
                role="alert"
                className="text-[12px] font-semibold text-rose-700"
              >
                {step.result.errors.length} satırda sorun var; hiçbir soru
                eklenmedi. Dosyayı düzeltip yeniden yükleyin.
              </p>
              <ul className="max-h-60 overflow-auto rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2 text-[12px] text-rose-900">
                {step.result.errors.map(error => (
                  <li key={`${error.row}-${error.reason}`}>
                    <span className="font-bold">Satır {error.row}:</span>{" "}
                    {error.reason}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-[12px] text-emerald-800">
                {step.result.ready} soru eklenmeye hazır.
              </p>
              <Button type="button" size="sm" onClick={() => void save()}>
                {step.result.ready} soruyu ekle
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
