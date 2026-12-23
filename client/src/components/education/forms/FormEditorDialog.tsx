import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  fieldIdFor,
  FIELD_TYPE_LABEL,
  MAX_FORM_FIELDS,
  saveForm,
  type FormField,
  type FormFieldType,
  type FormTemplate,
} from "@/education/formService";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Form düzenleyici (U5a). Ad, açıklama, alanlar: ad, tür, zorunlu, seçenekler;
 * sıralama ve silme. Kurallar sunucuda (`save_form`); buradaki denetim yalnız
 * kullanıcı deneyimi.
 */
export type FormDraft = {
  formId: string | null;
  template: FormTemplate;
  title: string;
  description: string;
  fields: FormField[];
  /** Yanıt almış formda alan kimliği değişmez (eski yanıtlar okunabilsin). */
  hasResponses: boolean;
};

export function FormEditorDialog({
  organizationId,
  draft,
  onClose,
  onSaved,
}: {
  organizationId: string;
  draft: FormDraft;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  const [fields, setFields] = useState<FormField[]>(draft.fields);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const update = (index: number, patch: Partial<FormField>) =>
    setFields(current =>
      current.map((field, i) => (i === index ? { ...field, ...patch } : field))
    );
  const move = (index: number, delta: number) =>
    setFields(current => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await saveForm({
        organizationId,
        formId: draft.formId,
        template: draft.template,
        title,
        description,
        fields,
      });
      onSaved();
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Form kaydedilemedi."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {draft.formId ? "Formu düzenle" : "Yeni form"}
          </DialogTitle>
          <DialogDescription>
            Alanları değiştirin, ekleyin ya da çıkarın. Kaydettikten sonra formu
            “Aç” ile yayınlarsınız.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Formun adı
            </span>
            <Input
              value={title}
              maxLength={120}
              onChange={event => setTitle(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Açıklama (formun başında görünür)
            </span>
            <textarea
              value={description}
              maxLength={1000}
              onChange={event => setDescription(event.target.value)}
              className="min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-[13px]"
            />
          </label>

          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Alanlar ({fields.length}/{MAX_FORM_FIELDS})
          </p>
          <ol className="space-y-2">
            {fields.map((field, index) => (
              <li
                key={field.id}
                className="space-y-2 rounded-xl border border-slate-200 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={field.label}
                    maxLength={120}
                    aria-label={`${index + 1}. alanın adı`}
                    onChange={event =>
                      update(index, { label: event.target.value })
                    }
                    className="min-w-0 flex-1 basis-48"
                  />
                  <ChoiceSelect
                    value={field.type}
                    aria-label={`${index + 1}. alanın türü`}
                    disabled={draft.hasResponses}
                    onChange={event => {
                      const type = event.target.value as FormFieldType;
                      update(index, {
                        type,
                        options:
                          type === "choice"
                            ? (field.options ?? ["Seçenek 1", "Seçenek 2"])
                            : undefined,
                      });
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2 text-[12px]"
                  >
                    {(Object.keys(FIELD_TYPE_LABEL) as FormFieldType[]).map(
                      type => (
                        <option key={type} value={type}>
                          {FIELD_TYPE_LABEL[type]}
                        </option>
                      )
                    )}
                  </ChoiceSelect>
                </div>
                {field.type === "choice" ? (
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-slate-500">
                      Seçenekler (her satıra bir tane, 2–20)
                    </span>
                    <textarea
                      value={(field.options ?? []).join("\n")}
                      onChange={event =>
                        update(index, {
                          options: event.target.value.split("\n").slice(0, 20),
                        })
                      }
                      className="min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-[12px]"
                    />
                  </label>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[12px] text-slate-700">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={event =>
                        update(index, { required: event.target.checked })
                      }
                    />
                    Zorunlu
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="Yukarı taşı"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="grid h-8 w-8 place-items-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Aşağı taşı"
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, 1)}
                      className="grid h-8 w-8 place-items-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Alanı sil"
                      disabled={fields.length <= 1}
                      onClick={() =>
                        setFields(current =>
                          current.filter((_, i) => i !== index)
                        )
                      }
                      className="grid h-8 w-8 place-items-center rounded-md text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            disabled={fields.length >= MAX_FORM_FIELDS}
            onClick={() =>
              setFields(current => [
                ...current,
                {
                  id: fieldIdFor(
                    "yeni alan",
                    current.map(field => field.id)
                  ),
                  label: "Yeni alan",
                  type: "short_text",
                  required: false,
                },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Alan ekle
          </button>
          {draft.hasResponses ? (
            <p className="text-[11px] text-slate-500">
              Bu form yanıt aldığı için alan türleri değiştirilemez; adları
              değiştirebilir, alan ekleyebilirsiniz.
            </p>
          ) : null}
          {problem ? (
            <p role="alert" className="text-[12px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="h-9 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
