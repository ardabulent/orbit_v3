import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { applyGeneratedSchedule } from "@/education/generatorApplyService";
import { educationKeys } from "@/education/queries/educationKeys";
import type { ScenarioResult } from "@/education/scheduleGenerator";
import { useOnlineLessons } from "../online/useOnlineLessons";

/**
 * U3c (karar 2026-12-06): seçilen öneriyi programa yazma onayı. Seçilen
 * sınıfların etkin dersleri arşive gider, önerinin dersleri yazılır; son
 * uygulama "Geri al" ile döner. Yerleşemeyen saat varsa yönetici seçer:
 * boş bırak ya da haftalık saati yerleşen kadar azalt.
 */
export function GeneratorApplyDialog({
  organizationId,
  scenarioTitle,
  result,
  classIds,
  classNames,
  currentLessonIds,
  onClose,
  onApplied,
}: {
  organizationId: string;
  scenarioTitle: string;
  result: ScenarioResult;
  classIds: readonly string[];
  classNames: readonly string[];
  /** Seçilen sınıfların şu an programdaki dersleri (arşive gidecek). */
  currentLessonIds: readonly string[];
  onClose: () => void;
  /** Yazıldıktan sonra öneriler temizlensin; yoksa "girdi değişti" uyarısı çıkar. */
  onApplied: () => void;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = result.unplaced.reduce((sum, row) => sum + row.missing, 0);
  const [reduceHours, setReduceHours] = useState(false);
  // U1 bağlantıları program satırına bağlıdır: eski satırla arşivde kalır,
  // yeni derse geçmez; geri alınca eski dersle birlikte döner.
  const online = useOnlineLessons(currentLessonIds);
  const linkedCount = [...(online.data?.values() ?? [])].filter(
    item => item.hasOwnLink
  ).length;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await applyGeneratedSchedule({
        organizationId,
        scenario: result.kind,
        classIds,
        placements: result.placements,
        reduceHours: missing > 0 && reduceHours,
      });
      onApplied();
      onClose();
      toast.success("Program uygulandı", {
        description: `${result.placements.length} ders yazıldı; eski dersler arşive alındı. Son uygulamayı "Geri al" ile geri döndürebilirsiniz.`,
      });
      void queryClient.invalidateQueries({
        queryKey: educationKeys.schedule(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["education", "generator"],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Program uygulanamadı.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={o => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Öneriyi programa yaz</DialogTitle>
          <DialogDescription>
            "{scenarioTitle}" önerisi {classNames.join(", ")} için yazılacak.
          </DialogDescription>
        </DialogHeader>

        <ul className="list-disc space-y-1 pl-5 text-[12px] leading-5 text-slate-700">
          <li>
            Bu sınıfların şu anki {currentLessonIds.length} dersi arşive
            alınacak.
          </li>
          <li>{result.placements.length} yeni ders yazılacak.</li>
          {result.outsideCount > 0 ? (
            <li>
              {result.outsideCount} ders öğretmenin uygun olmadığı saate
              düşüyor. Program sekmesinde öğretmene göre süzünce "Uygunluk dışı"
              olarak görünür.
            </li>
          ) : null}
          {linkedCount > 0 ? (
            <li className="font-semibold text-amber-800">
              Arşive gidecek {linkedCount} dersin kendi çevrim içi bağlantısı
              var. Bağlantılar yeni derslere taşınmaz; gerekirse yeniden girin.
              Öğretmenin sabit odası (Ayarlar) etkilenmez.
            </li>
          ) : null}
          <li>
            Son uygulamayı daha sonra "Geri al" ile geri döndürebilirsiniz.
          </li>
        </ul>

        {missing > 0 ? (
          <fieldset className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] text-rose-900">
            <legend className="px-1 font-bold">
              {missing} saat yerleşemedi. Ne yapılsın?
            </legend>
            <label className="mt-1 flex items-start gap-2">
              <input
                type="radio"
                name="yerlesemeyen"
                checked={!reduceHours}
                onChange={() => setReduceHours(false)}
                className="mt-0.5"
              />
              <span>
                <span className="font-bold">Boş bırak.</span> Haftalık saat
                değişmez; eksik dersleri sonra elle eklersiniz.
              </span>
            </label>
            <label className="mt-2 flex items-start gap-2">
              <input
                type="radio"
                name="yerlesemeyen"
                checked={reduceHours}
                onChange={() => setReduceHours(true)}
                className="mt-0.5"
              />
              <span>
                <span className="font-bold">Haftalık saati azalt.</span> Dersin
                haftalık saati yerleşen kadar olur; geri alınca eski haline
                döner.
              </span>
            </label>
          </fieldset>
        ) : null}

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
            className="h-9 rounded-lg bg-blue-600 px-4 text-[12px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Yazılıyor…" : "Programa yaz"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
