import { useState } from "react";
import { Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { useHomeworkAttachments } from "@/education/educationQueries";
import {
  attachmentDownloadUrl,
  formatFileSize,
  removeHomeworkAttachment,
  type HomeworkAttachment,
} from "@/education/homeworkAttachmentService";

/**
 * Ödevin ekleri (ana plan 4.19): tıklayınca süreli bağlantıyla yeni sekmede
 * açılır. `canRemove` verilirse (ödev penceresi, yönetici/öğretmen) her ekin
 * yanında kaldırma düğmesi çıkar. Ek yoksa hiçbir şey çizilmez.
 */
export function HomeworkAttachmentChips({
  homeworkId,
  canRemove = false,
}: {
  homeworkId: string;
  canRemove?: boolean;
}) {
  const query = useHomeworkAttachments();
  const [busyId, setBusyId] = useState<string | null>(null);
  const items = (query.data ?? []).filter(
    item => item.homeworkId === homeworkId
  );
  if (items.length === 0) return null;

  const open = async (item: HomeworkAttachment) => {
    // Pencere tıklama anında açılır (açılır pencere engeline takılmasın),
    // bağlantı gelince adrese gidilir.
    // "noopener" verilirse tarayıcı tutamaç döndürmez; bağı elle kesilir.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setBusyId(item.id);
    try {
      const url = await attachmentDownloadUrl(item.objectPath);
      if (tab) tab.location.href = url;
      else
        toast.info("Dosya bağlantısı hazır", {
          description:
            "Açılır pencere engellendi; tarayıcı izin verirse yeniden deneyin.",
        });
    } catch (err: unknown) {
      tab?.close();
      toast.error("Dosya açılamadı", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: HomeworkAttachment) => {
    setBusyId(item.id);
    try {
      await removeHomeworkAttachment(item);
      toast.success("Ek kaldırıldı", { description: item.fileName });
    } catch (err: unknown) {
      toast.error("Ek kaldırılamadı", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
      void query.refetch();
    }
  };

  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Ödev ekleri">
      {items.map(item => (
        <li
          key={item.id}
          className="inline-flex max-w-full items-center rounded-lg border border-slate-200 bg-white"
        >
          <button
            type="button"
            onClick={() => void open(item)}
            disabled={busyId === item.id}
            className="inline-flex min-w-0 items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:text-blue-700 disabled:opacity-50"
            title="Aç / indir"
          >
            <Paperclip
              className="h-3.5 w-3.5 shrink-0 text-slate-400"
              aria-hidden
            />
            <span className="truncate">{item.fileName}</span>
            <span className="shrink-0 text-slate-400">
              {formatFileSize(item.sizeBytes)}
            </span>
          </button>
          {canRemove ? (
            <button
              type="button"
              onClick={() => void remove(item)}
              disabled={busyId === item.id}
              aria-label={`${item.fileName} ekini kaldır`}
              className="border-l border-slate-200 px-1.5 py-1 text-slate-400 transition hover:text-rose-600 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
