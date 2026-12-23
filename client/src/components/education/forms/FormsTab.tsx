import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Plus } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { isDemoSite } from "@/auth/runtime";
import {
  formPublicUrl,
  loadForms,
  setFormStatus,
  TEMPLATE_LABEL,
  TEMPLATES,
  type FormTemplate,
  type OrganizationForm,
} from "@/education/formService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { FormEditorDialog, type FormDraft } from "./FormEditorDialog";
import { FormResponsesDialog } from "./FormResponsesDialog";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Kayıt ve Ödemeler → Formlar (U5a, 2026-12-07; yalnız yönetici). Şablondan
 * form hazırlama, açma/kapatma, paylaşım bağlantısı, yanıtlar.
 */
const STATUS_LABEL: Record<OrganizationForm["status"], string> = {
  draft: "Taslak",
  open: "Açık",
  closed: "Kapalı",
};
const STATUS_TONE: Record<OrganizationForm["status"], string> = {
  draft: "bg-slate-100 text-slate-700",
  open: "bg-emerald-50 text-emerald-700",
  closed: "bg-amber-50 text-amber-800",
};

export function FormsTab() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const queryClient = useQueryClient();
  const key = ["forms", organizationId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadForms(organizationId as string),
    enabled: Boolean(organizationId),
  });
  const [draft, setDraft] = useState<FormDraft | null>(null);
  const [viewing, setViewing] = useState<OrganizationForm | null>(null);
  const [template, setTemplate] = useState<FormTemplate>("scholarship");
  const rows = query.data ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const changeStatus = async (
    form: OrganizationForm,
    status: "open" | "closed" | "archived"
  ) => {
    try {
      await setFormStatus(form.id, status);
      await refresh();
      toast.success(
        status === "open"
          ? "Form açıldı; bağlantı artık yanıt alıyor"
          : status === "closed"
            ? "Form kapatıldı"
            : "Form kaldırıldı"
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "İşlem yapılamadı.");
    }
  };

  const copyLink = async (form: OrganizationForm) => {
    const url = formPublicUrl(form.publicKey);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Bağlantı kopyalandı", { description: url });
    } catch (error) {
      console.warn("[forms] panoya kopyalanamadı", error);
      toast.info("Bağlantı", { description: url });
    }
  };

  if (!organizationId) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="min-w-0 flex-1 basis-56">
          <span className="mb-1 block text-[11px] font-bold text-slate-600">
            Şablon
          </span>
          <ChoiceSelect
            value={template}
            onChange={event => setTemplate(event.target.value as FormTemplate)}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-[13px]"
          >
            {(Object.keys(TEMPLATE_LABEL) as FormTemplate[]).map(t => (
              <option key={t} value={t}>
                {TEMPLATE_LABEL[t]}
              </option>
            ))}
          </ChoiceSelect>
        </label>
        <button
          type="button"
          disabled={isDemoSite}
          title={isDemoSite ? "Demo sitesinde form hazırlanmaz" : undefined}
          onClick={() =>
            setDraft({
              formId: null,
              template,
              title: TEMPLATES[template].title,
              description: TEMPLATES[template].description,
              fields: TEMPLATES[template].fields.map(field => ({ ...field })),
              hasResponses: false,
            })
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[12px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Şablondan form hazırla
        </button>
      </div>

      {query.isLoading ? (
        <p className="text-[12px] text-slate-500">Yükleniyor…</p>
      ) : query.isError ? (
        <p role="alert" className="text-[12px] text-rose-700">
          Formlar okunamadı.
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-[12px] text-slate-500">
          Henüz form yok. Bir şablon seçip başlayın; bursluluk başvurusu, ön
          kayıt ve memnuniyet anketi hazır gelir.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map(form => (
            <li
              key={form.id}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-slate-900">
                    {form.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {[
                      TEMPLATE_LABEL[form.template],
                      `${form.responseCount} yanıt`,
                      form.lastResponseAt
                        ? `son yanıt ${formatTrDate(orbitLocalDate(form.lastResponseAt))}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_TONE[form.status]}`}
                >
                  {STATUS_LABEL[form.status]}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {form.status === "open" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void copyLink(form)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[11px] font-bold text-white hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      Bağlantıyı kopyala
                    </button>
                    <button
                      type="button"
                      onClick={() => void changeStatus(form, "closed")}
                      className="h-8 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Kapat
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isDemoSite}
                    onClick={() => void changeStatus(form, "open")}
                    className="h-8 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {form.status === "draft" ? "Aç ve yayınla" : "Yeniden aç"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewing(form)}
                  className="h-8 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  Yanıtlar ({form.responseCount})
                </button>
                <button
                  type="button"
                  disabled={isDemoSite}
                  onClick={() =>
                    setDraft({
                      formId: form.id,
                      template: form.template,
                      title: form.title,
                      description: form.description ?? "",
                      fields: form.fields.map(field => ({ ...field })),
                      hasResponses: form.responseCount > 0,
                    })
                  }
                  className="h-8 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Düzenle
                </button>
                {form.status !== "open" ? (
                  <button
                    type="button"
                    onClick={() => void changeStatus(form, "archived")}
                    className="h-8 rounded-lg px-3 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Kaldır
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {draft ? (
        <FormEditorDialog
          organizationId={organizationId}
          draft={draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null);
            toast.success("Form kaydedildi");
            void refresh();
          }}
        />
      ) : null}
      {viewing ? (
        <FormResponsesDialog
          form={viewing}
          onClose={() => {
            setViewing(null);
            void refresh();
          }}
        />
      ) : null}
    </div>
  );
}
