import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, PlayCircle, Plus } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { Input } from "@/components/ui/input";
import { useSubjects } from "@/education/educationQueries";
import {
  addClassResource,
  archiveClassResource,
  CLASS_FILE_ACCEPT,
  loadClassResources,
  RESOURCE_KIND_LABEL,
  uploadClassFile,
  validateClassFile,
} from "@/education/classResourceService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { ResourcePlayerDialog } from "./ResourcePlayerDialog";
import { openClassFileInNewTab } from "./openClassFile";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * Sınıfın "Kaynaklar" bölümü (U4a, 2026-12-07) — sınıf detayında, öğretmen
 * ve yönetici için. Bağlantı listede yok; "Aç" sunucudan oynatma adresini
 * ister. Ekleme ve kaldırma yalnız sınıfın öğretmenine ve yöneticiye
 * (sunucu kuralı; `can_edit` yalnız düğmeleri gösterir).
 *
 * U4b: hassas belgeler bağlantı yerine ORBIT'e yüklenir (kapalı depo, 10 MB,
 * sınıf başına 100); yeni sekmede beş dakikalık bağlantıyla açılır.
 */
export function ClassResourcesPanel({ classId }: { classId: string }) {
  const queryClient = useQueryClient();
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  const key = ["class-resources", classId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadClassResources(classId),
  });
  const subjectsQuery = useSubjects();
  const subjects = subjectsQuery.data?.rows ?? [];
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"link" | "file">("link");
  const [file, setFile] = useState<File | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const rows = query.data ?? [];
  // Sınıf detayını yalnız personel açar; listeyi okuyabilen personel
  // (sınıfın öğretmeni, yönetici) sunucuda ekleyebilir de.
  const canEdit = query.isSuccess;

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (mode === "file") {
        if (!file || !organizationId) throw new Error("Bir dosya seçin.");
        await uploadClassFile({
          organizationId,
          classId,
          title,
          file,
          subjectId: subjectId || null,
        });
      } else {
        await addClassResource({
          classId,
          title,
          url,
          subjectId: subjectId || null,
        });
      }
      toast.success(mode === "file" ? "Belge yüklendi" : "Kaynak eklendi");
      setTitle("");
      setUrl("");
      setFile(null);
      setSubjectId("");
      setAdding(false);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Kaynak eklenemedi.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await archiveClassResource(id);
      toast.success("Kaynak kaldırıldı");
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Kaynak kaldırılamadı."
      );
    }
  };

  return (
    <div className="space-y-3">
      {query.isLoading ? (
        <p className="text-[11px] text-slate-400">Yükleniyor…</p>
      ) : query.isError ? (
        <p role="alert" className="text-[11px] text-rose-700">
          {query.error instanceof Error
            ? query.error.message
            : "Kaynaklar okunamadı."}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-[11px] text-slate-400">
          Bu sınıfa henüz kaynak eklenmedi.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map(row => (
            <li key={row.id} className="flex flex-wrap items-center gap-2 py-2">
              <button
                type="button"
                onClick={() =>
                  row.kind === "file"
                    ? void openClassFileInNewTab(row.id)
                    : setPlaying(row.id)
                }
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                {row.kind === "file" ? (
                  <FileText
                    className="h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden
                  />
                ) : (
                  <PlayCircle
                    className="h-4 w-4 shrink-0 text-blue-600"
                    aria-hidden
                  />
                )}
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-slate-800">
                    {row.title}
                  </span>
                  <span className="block text-[10px] text-slate-500">
                    {[
                      RESOURCE_KIND_LABEL[row.kind],
                      row.subjectName,
                      row.addedBy,
                      formatTrDate(orbitLocalDate(row.createdAt)),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </button>
              {row.canEdit ? (
                <button
                  type="button"
                  onClick={() => void remove(row.id)}
                  className="rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Kaldır
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !adding ? (
        <button
          type="button"
          onClick={() => {
            setProblem(null);
            setAdding(true);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Kaynak ekle
        </button>
      ) : null}

      {adding ? (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div
            role="radiogroup"
            aria-label="Kaynak türü"
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                ["link", "Bağlantı"],
                ["file", "Belge yükle"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => {
                  setMode(value);
                  setProblem(null);
                }}
                className={`min-h-8 rounded-md text-[11px] font-bold ${
                  mode === value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Ad
            </span>
            <Input
              value={title}
              maxLength={120}
              placeholder="Türev konu anlatımı"
              onChange={event => setTitle(event.target.value)}
            />
          </label>
          {mode === "link" ? (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-slate-600">
                Bağlantı
              </span>
              <Input
                value={url}
                maxLength={500}
                inputMode="url"
                placeholder="https://youtu.be/… ya da https://drive.google.com/…"
                onChange={event => setUrl(event.target.value)}
              />
            </label>
          ) : (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-slate-600">
                Belge (PDF, JPG, PNG, WEBP · en çok 10 MB)
              </span>
              <input
                type="file"
                accept={CLASS_FILE_ACCEPT}
                onChange={event => {
                  const chosen = event.target.files?.[0] ?? null;
                  setFile(chosen);
                  setProblem(chosen ? validateClassFile(chosen) : null);
                  if (chosen && !title.trim()) {
                    setTitle(chosen.name.replace(/\.[^.]+$/, "").slice(0, 120));
                  }
                }}
                className="block w-full min-w-0 text-[12px] text-slate-700 file:mr-2 file:rounded-md file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:text-[11px] file:font-bold"
              />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Ders (isteğe bağlı)
            </span>
            <ChoiceSelect
              value={subjectId}
              onChange={event => setSubjectId(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
            >
              <option value="">Ders seçilmedi</option>
              {subjects.map(subject => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </ChoiceSelect>
          </label>
          {mode === "link" ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900">
              YouTube “liste dışı” videosu ya da “Bağlantıya sahip herkes” ile
              paylaşılmış Drive dosyası ekleyin. Bağlantı yalnız bu sınıfın
              öğrencilerine ve öğretmenlerine açılır, ama açan biri onu dışarı
              verebilir; hassas belgeleri (deneme kitapçığı, cevap anahtarı)
              “Belge yükle” ile ekleyin.
            </p>
          ) : (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] leading-4 text-emerald-900">
              Belge ORBIT'in kapalı deposunda durur; yalnız bu sınıfın
              öğrencileri ve öğretmenleri açabilir, açma bağlantısı beş dakikada
              geçersiz olur. Sınıf başına en çok 100 belge.
            </p>
          )}
          {problem ? (
            <p role="alert" className="text-[11px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                busy ||
                !title.trim() ||
                (mode === "link"
                  ? !url.trim()
                  : !file || Boolean(validateClassFile(file)))
              }
              onClick={() => void submit()}
              className="h-8 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy
                ? mode === "file"
                  ? "Yükleniyor…"
                  : "Ekleniyor…"
                : mode === "file"
                  ? "Yükle"
                  : "Ekle"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setAdding(false)}
              className="h-8 rounded-lg px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : null}

      <ResourcePlayerDialog
        resourceId={playing}
        onClose={() => setPlaying(null)}
      />
    </div>
  );
}
