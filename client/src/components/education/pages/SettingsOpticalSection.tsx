import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { Skeleton } from "@/components/ui/skeleton";
import {
  educationKeys,
  useOpticalTemplates,
} from "@/education/educationQueries";
import { startingTemplate, type OpticalTemplate } from "@/education/opticalDat";
import {
  archiveOpticalTemplate,
  saveOpticalTemplate,
  type SavedOpticalTemplate,
} from "@/education/opticalTemplateService";
import { EXAM_TEMPLATES } from "@/education/examNetService";
import { OpticalTemplateEditor } from "./OpticalTemplateEditor";
import { OpticalTemplateWizard } from "./OpticalTemplateWizard";

/**
 * Ayarlar → Optik Okuyucu (ana plan 4.20, 2026-12-02).
 *
 * Kurum, okuyucusunun .dat satırını bir kez tarif eder; sonuç girerken
 * yalnız dosya seçilir. Yalnız yönetici görür ve kaydeder (RLS; bu ekran
 * yalnız kullanıcı deneyimi).
 */

/**
 * Yeni şablon önce sihirbazla (örnek dosyadan tahmin, 2026-12-23); sayılı
 * düzenleyici var olanı düzenlemek ve "Gelişmiş" için kalır.
 */
type Editing =
  | { mode: "wizard" }
  | {
      mode: "editor";
      id: string | null;
      name: string;
      template: OpticalTemplate;
    };

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export function SettingsOpticalSection() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId;
  const queryClient = useQueryClient();
  const query = useOpticalTemplates();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] =
    useState<SavedOpticalTemplate | null>(null);

  const refresh = () =>
    organizationId
      ? queryClient.invalidateQueries({
          queryKey: educationKeys.opticalTemplates(organizationId),
        })
      : Promise.resolve();

  const save = async (name: string, template: OpticalTemplate) => {
    if (!organizationId || !editing) return;
    setSaving(true);
    try {
      await saveOpticalTemplate({
        organizationId,
        id: editing.mode === "editor" ? editing.id : null,
        name,
        template,
      });
      await refresh();
      toast.success("Şablon kaydedildi.");
      setEditing(null);
    } catch (error) {
      toast.error(errorText(error, "Şablon kaydedilemedi."));
    } finally {
      setSaving(false);
    }
  };

  const archive = async (target: SavedOpticalTemplate) => {
    if (!organizationId) return;
    setArchivingId(target.id);
    try {
      await archiveOpticalTemplate(organizationId, target.id);
      await refresh();
      toast.success(`"${target.name}" arşivlendi.`);
      setConfirmArchive(null);
    } catch (error) {
      toast.error(errorText(error, "Şablon arşivlenemedi."));
    } finally {
      setArchivingId(null);
    }
  };

  if (editing?.mode === "wizard") {
    return (
      <div>
        <h2 className="font-display text-[18px] font-extrabold text-slate-900">
          Optik okuyucuyu tanıtın
        </h2>
        <p className="mt-0.5 max-w-xl text-[12px] text-slate-500">
          Bir kez yapılır. Sonuç girerken yalnız dosyayı seçersiniz.
        </p>
        <div className="mt-5">
          <OpticalTemplateWizard
            saving={saving}
            canSave={!isDemoMode}
            onSave={(name, template) => void save(name, template)}
            onCancel={() => setEditing(null)}
            onAdvanced={(name, template) =>
              setEditing({ mode: "editor", id: null, name, template })
            }
          />
        </div>
      </div>
    );
  }

  if (editing) {
    return (
      <div>
        <h2 className="font-display text-[18px] font-extrabold text-slate-900">
          {editing.id ? "Şablonu düzenle" : "Yeni optik form şablonu"}
        </h2>
        {isDemoMode ? (
          <p className="mt-2 text-[12px] text-amber-800">
            Örnek veri kipinde şablon kaydedilmez; düzenleyiciyi
            deneyebilirsiniz.
          </p>
        ) : null}
        <div className="mt-5">
          <OpticalTemplateEditor
            initialName={editing.name}
            initialTemplate={editing.template}
            saving={saving}
            canSave={!isDemoMode}
            onSave={(name, template) => void save(name, template)}
            onCancel={() => setEditing(null)}
          />
        </div>
      </div>
    );
  }

  const templates = query.data ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] font-extrabold text-slate-900">
            Optik okuyucu
          </h2>
          <p className="mt-0.5 max-w-xl text-[12px] text-slate-500">
            Okuyucunuzun ürettiği bir dosyayı bir kez gösterin; numarayı, adı ve
            cevapları biz buluruz, siz yalnız doğru mu diye bakarsınız. Sonuç
            girerken yalnız dosyayı seçersiniz.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ mode: "wizard" })}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-[11px] font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Okuyucuyu tanıt
        </button>
      </div>

      <div className="mt-5 rounded-xl border border-slate-200/80 bg-white shadow-sm">
        {isDemoMode ? (
          <p className="p-6 text-center text-[13px] text-slate-500">
            Örnek veri kipinde şablon saklanmaz. "Okuyucuyu tanıt" ile sihirbazı
            deneyebilirsiniz.
          </p>
        ) : query.isLoading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : query.isError ? (
          <p className="p-6 text-center text-[13px] text-rose-600">
            {errorText(query.error, "Şablonlar yüklenemedi.")}
          </p>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center text-[13px] text-slate-500">
            <ScanLine className="h-6 w-6 text-slate-400" aria-hidden />
            Henüz şablon yok.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {templates.map(item => (
              <li
                key={item.id}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-[13px] font-bold text-slate-900">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.template
                      ? item.template.sections
                          .map(s => `${s.name} ${s.questionCount}`)
                          .join(" · ")
                      : "Tarif okunamadı; düzenleyip yeniden kaydedin."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {confirmArchive?.id === item.id ? (
                    <>
                      <span className="text-[11px] text-slate-600">
                        Arşivlensin mi?
                      </span>
                      <button
                        type="button"
                        disabled={archivingId === item.id}
                        onClick={() => void archive(item)}
                        className="inline-flex h-8 items-center rounded-lg bg-rose-600 px-3 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        Evet, arşivle
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmArchive(null)}
                        className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[11px] font-semibold text-slate-700"
                      >
                        Vazgeç
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            mode: "editor",
                            id: item.id,
                            name: item.name,
                            template:
                              item.template ??
                              startingTemplate(EXAM_TEMPLATES[0].sections),
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden /> Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmArchive(item)}
                        className="inline-flex h-8 items-center rounded-lg px-3 text-[11px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        Arşivle
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
