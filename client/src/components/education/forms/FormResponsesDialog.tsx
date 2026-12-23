import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildResponsesCsv,
  CONVERTIBLE_TEMPLATES,
  loadFormResponses,
  RESPONSE_STATUS_LABEL,
  setFormResponseStatus,
  type FormResponse,
  type OrganizationForm,
} from "@/education/formService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { downloadCsv } from "@/organization/accountListService";
import { ConvertResponsePanel } from "./ConvertResponsePanel";
import { RatingSummaryPanel } from "./RatingSummaryPanel";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Bir formun yanıtları (U5a): başvuru kodu, tarih, durum (Alındı /
 * İnceleniyor / Kabul / Ret), alanlar; Türkçe Excel CSV. Yanıtlar 1 yıl
 * sonra gece temizliğinde silinir.
 *
 * U5b: bursluluk / ön kayıt yanıtında "Öğrenciye çevir"; puan sorusu olan
 * formda anket özeti.
 */
export function FormResponsesDialog({
  form,
  onClose,
}: {
  form: OrganizationForm;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const key = ["form-responses", form.id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadFormResponses(form.id),
  });
  const rows = query.data ?? [];
  const dateOf = (iso: string) => formatTrDate(orbitLocalDate(iso));

  const changeStatus = async (
    row: FormResponse,
    status: FormResponse["status"]
  ) => {
    try {
      await setFormResponseStatus(row.id, status);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Durum değiştirilemedi."
      );
    }
  };

  const exportCsv = () => {
    downloadCsv(
      `${form.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "form"}-yanitlar.csv`,
      buildResponsesCsv(form.fields, rows, dateOf)
    );
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="pr-6">{form.title} — yanıtlar</DialogTitle>
          <DialogDescription>
            Yanıtlar 1 yıl sonra kendiliğinden silinir.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-slate-600">{rows.length} yanıt</p>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={exportCsv}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Excel'e aktar
          </button>
        </div>
        {form.fields.some(field => field.type === "rating") &&
        rows.length > 0 ? (
          <RatingSummaryPanel formId={form.id} />
        ) : null}
        {query.isLoading ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : query.isError ? (
          <p role="alert" className="text-[12px] text-rose-700">
            Yanıtlar okunamadı.
          </p>
        ) : rows.length === 0 ? (
          <p className="text-[12px] text-slate-500">Henüz yanıt yok.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map(row => (
              <li
                key={row.id}
                className="rounded-xl border border-slate-200 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[13px] font-bold text-slate-800">
                    {row.code}
                    <span className="ml-2 font-sans text-[11px] font-normal text-slate-500">
                      {dateOf(row.createdAt)}
                    </span>
                  </p>
                  <ChoiceSelect
                    value={row.status}
                    aria-label={`${row.code} durumu`}
                    onChange={event =>
                      void changeStatus(
                        row,
                        event.target.value as FormResponse["status"]
                      )
                    }
                    className="h-8 rounded-md border border-input bg-background px-2 text-[12px]"
                  >
                    {(
                      Object.keys(
                        RESPONSE_STATUS_LABEL
                      ) as FormResponse["status"][]
                    ).map(status => (
                      <option key={status} value={status}>
                        {RESPONSE_STATUS_LABEL[status]}
                      </option>
                    ))}
                  </ChoiceSelect>
                </div>
                <dl className="mt-2 grid gap-x-4 gap-y-1 text-[12px] sm:grid-cols-2">
                  {form.fields.map(field =>
                    row.answers[field.id] ? (
                      <div key={field.id} className="min-w-0">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {field.label}
                        </dt>
                        <dd className="break-words text-slate-800">
                          {row.answers[field.id]}
                        </dd>
                      </div>
                    ) : null
                  )}
                </dl>
                {CONVERTIBLE_TEMPLATES.includes(form.template) ? (
                  <ConvertResponsePanel
                    fields={form.fields}
                    response={row}
                    onConverted={() => {
                      void queryClient.invalidateQueries({ queryKey: key });
                      // Öğrenciler ve veliler listesi yeni kaydı göstersin.
                      void queryClient.invalidateQueries({
                        queryKey: ["education", "students"],
                      });
                      void queryClient.invalidateQueries({
                        queryKey: ["education", "guardians"],
                      });
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
