import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  loadLastGeneratorRun,
  undoGeneratedSchedule,
  type LastGeneratorRun as Run,
} from "@/education/generatorApplyService";
import { educationKeys } from "@/education/queries/educationKeys";
import { SCENARIOS } from "@/education/scheduleGenerator";
import { ErrorState } from "../shared";

const WHEN = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * U3c: kurumun geri alınabilecek son uygulaması. Geri al, yazılan dersleri
 * arşive, arşivlenenleri programa geri koyar; arada elle eklenen bir ders
 * çakışırsa sunucu durur ve çakışmayı söyler.
 */
export function LastGeneratorRun({
  organizationId,
}: {
  organizationId: string;
}) {
  const last = useQuery({
    queryKey: educationKeys.generatorLastRun(organizationId),
    queryFn: () => loadLastGeneratorRun(organizationId),
    enabled: Boolean(organizationId),
  });
  const [confirming, setConfirming] = useState<Run | null>(null);

  if (last.isError) {
    return (
      <div className="mt-3">
        <ErrorState
          message="Son uygulama alınamadı."
          onRetry={() => void last.refetch()}
        />
      </div>
    );
  }
  const run = last.data;
  // Pencere karttan bağımsız açık kalır: başka bir sekme bu arada geri alır
  // ya da yeni bir uygulama yaparsa kart değişir, ama pencere sessizce
  // kaybolmaz; basılınca sunucunun yanıtı ("zaten geri alındı") görünür.
  const dialog = confirming ? (
    <UndoDialog
      organizationId={organizationId}
      run={confirming}
      onClose={() => setConfirming(null)}
    />
  ) : null;
  if (!run) return dialog;
  const title =
    SCENARIOS.find(item => item.kind === run.scenario)?.title ?? "Öneri";

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0">
        <span className="font-bold text-slate-900">Son uygulama:</span> {title}{" "}
        · {run.classNames.join(", ")} · {WHEN.format(new Date(run.createdAt))} ·{" "}
        {run.createdCount} ders yazıldı, {run.archivedCount} ders arşive alındı
      </p>
      <button
        type="button"
        onClick={() => setConfirming(run)}
        className="h-9 shrink-0 self-start rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-bold text-slate-700 hover:bg-slate-100 sm:self-auto"
      >
        Geri al
      </button>
      {dialog}
    </div>
  );
}

function UndoDialog({
  organizationId,
  run,
  onClose,
}: {
  organizationId: string;
  run: Run;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await undoGeneratedSchedule(run.runId);
      onClose();
      toast.success("Son uygulama geri alındı", {
        description: `${run.classNames.join(", ")} programı uygulamadan önceki haline döndü.`,
      });
      void queryClient.invalidateQueries({
        queryKey: educationKeys.schedule(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["education", "generator"],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Geri alınamadı.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={o => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Son uygulamayı geri al</DialogTitle>
          <DialogDescription>
            {run.classNames.join(", ")} için yazılan {run.createdCount} ders
            arşive alınacak, önceki {run.archivedCount} ders programa geri
            dönecek. Haftalık saatler azaltıldıysa eski haline döner.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-[12px] font-medium text-rose-700"
          >
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-9 rounded-lg border border-slate-200 px-4 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="h-9 rounded-lg bg-rose-600 px-4 text-[12px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? "Geri alınıyor…" : "Geri al"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
