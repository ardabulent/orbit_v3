import { Rocket } from "lucide-react";
import {
  buildSetupSteps,
  completedSteps,
  SETUP_STEP_COUNT,
} from "@/education/setupWizard";
import { useSetupStatus } from "@/education/useSetupStatus";

/**
 * Genel Bakış'ta "Kurulumu tamamla (n/10)" kartı (K2a, 2026-12-07). On adım
 * da bitince kendiliğinden kaybolur; okunamazsa sessizce görünmez (Ayarlar →
 * Kurulum aynı hatayı açıkça gösterir).
 */
export function SetupProgressCard({ onOpen }: { onOpen: () => void }) {
  const query = useSetupStatus();
  if (!query.data) return null;
  const steps = buildSetupSteps(query.data);
  const done = completedSteps(steps);
  if (done >= SETUP_STEP_COUNT) return null;
  const next = steps.find(step => step.state !== "done");

  return (
    <section className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white">
        <Rocket className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold text-slate-900">
          Kurulumu tamamla ({done}/{SETUP_STEP_COUNT})
        </p>
        {next ? (
          <p className="text-[11px] text-slate-600">
            Sıradaki adım: {next.title}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex h-8 items-center rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700"
      >
        Kurulumu aç
      </button>
    </section>
  );
}
