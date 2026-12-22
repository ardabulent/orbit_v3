import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, History } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { educationKeys } from "@/education/educationQueries";
import {
  describeBlocker,
  getLastStudentImport,
  lastImportKey,
  undoLastStudentImport,
  type UndoBlocker,
} from "@/education/studentImportUndo";

const UNDO_DAYS = 7;

const dateTime = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
const dayOnly = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Istanbul",
});

/**
 * Ayarlar → Veri içe aktarma: "Son aktarım" kartı ve **Geri al** (2026-12-21).
 * Yalnız geri alınabilir bir aktarım varken görünür. Silme kararını ve
 * engelleri veritabanı verir (`undo_last_student_import`); kart yalnız
 * gösterir. Düğmenin gizlenmesi güvenlik sınırı değildir.
 */
export function LastImportCard({ organizationId }: { organizationId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: lastImportKey(organizationId),
    queryFn: () => getLastStudentImport(organizationId),
  });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blockers, setBlockers] = useState<UndoBlocker[] | null>(null);

  const last = query.data;
  if (!last || !last.canUndo) return null;

  const until = new Date(
    new Date(last.createdAt).getTime() + UNDO_DAYS * 24 * 60 * 60 * 1000
  );
  const counts = [
    `${last.students} öğrenci`,
    last.guardiansCreated > 0 ? `${last.guardiansCreated} yeni veli` : null,
    last.classesCreated > 0 ? `${last.classesCreated} yeni sınıf` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const undo = async () => {
    setBusy(true);
    try {
      const result = await undoLastStudentImport(organizationId);
      if (!result.undone) {
        setBlockers(result.blockers);
        return;
      }
      toast.success(`${result.students} öğrenci geri alındı`);
      setBlockers(null);
      void queryClient.invalidateQueries({ queryKey: educationKeys.all });
      void queryClient.invalidateQueries({
        queryKey: lastImportKey(organizationId),
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Geri alma tamamlanamadı."
      );
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <History className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-extrabold text-slate-800">
              Son aktarım · {dateTime.format(new Date(last.createdAt))}
              {last.createdByName ? ` · ${last.createdByName}` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {counts} · {dayOnly.format(until)} tarihine kadar geri alınabilir
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(true)}
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 px-3 text-[12px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          Geri al
        </button>
      </div>

      {blockers ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
          <p className="flex items-center gap-1.5 font-extrabold">
            <AlertTriangle className="h-3.5 w-3.5" />
            Geri alınamadı; hiçbir şey silinmedi
          </p>
          <p className="mt-1">
            Aktarımdan sonra bu öğrencilere bilgi girilmiş:
          </p>
          <ul className="mt-1 list-disc pl-4">
            {blockers.map(b => (
              <li key={b.table}>{describeBlocker(b)}</li>
            ))}
          </ul>
          <p className="mt-1">
            Bu öğrencileri Öğrenciler sayfasından tek tek arşivleyebilirsiniz.
          </p>
        </div>
      ) : null}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Son aktarım geri alınsın mı?</AlertDialogTitle>
            <AlertDialogDescription>
              {counts} kalıcı olarak silinir. Bu işlem geri alınamaz. Kurumda
              önceden olan veli ve sınıflara dokunulmaz. Aktarımdan sonra bu
              öğrencilere bilgi girildiyse hiçbir şey silinmez.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={event => {
                event.preventDefault();
                void undo();
              }}
              className="bg-rose-600 hover:bg-rose-700"
            >
              {busy ? "Geri alınıyor…" : "Geri al"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
