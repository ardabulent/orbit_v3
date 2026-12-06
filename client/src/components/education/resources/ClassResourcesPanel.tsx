import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PlayCircle, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSubjects } from "@/education/educationQueries";
import {
  addClassResource,
  archiveClassResource,
  loadClassResources,
  RESOURCE_KIND_LABEL,
} from "@/education/classResourceService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { ResourcePlayerDialog } from "./ResourcePlayerDialog";

/**
 * Sınıfın "Kaynaklar" bölümü (U4a, 2026-12-07) — sınıf detayında, öğretmen
 * ve yönetici için. Bağlantı listede yok; "Aç" sunucudan oynatma adresini
 * ister. Ekleme ve kaldırma yalnız sınıfın öğretmenine ve yöneticiye
 * (sunucu kuralı; `can_edit` yalnız düğmeleri gösterir).
 */
export function ClassResourcesPanel({ classId }: { classId: string }) {
  const queryClient = useQueryClient();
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
      await addClassResource({
        classId,
        title,
        url,
        subjectId: subjectId || null,
      });
      toast.success("Kaynak eklendi");
      setTitle("");
      setUrl("");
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
                onClick={() => setPlaying(row.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <PlayCircle
                  className="h-4 w-4 shrink-0 text-blue-600"
                  aria-hidden
                />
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
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-600">
              Ders (isteğe bağlı)
            </span>
            <select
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
            </select>
          </label>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900">
            YouTube “liste dışı” videosu ya da “Bağlantıya sahip herkes” ile
            paylaşılmış Drive dosyası ekleyin. Bağlantı yalnız bu sınıfın
            öğrencilerine ve öğretmenlerine açılır, ama açan biri onu dışarı
            verebilir; hassas belgeleri (deneme kitapçığı, cevap anahtarı)
            bağlantı olarak eklemeyin.
          </p>
          {problem ? (
            <p role="alert" className="text-[11px] font-semibold text-rose-700">
              {problem}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !title.trim() || !url.trim()}
              onClick={() => void submit()}
              className="h-8 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Ekleniyor…" : "Ekle"}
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
