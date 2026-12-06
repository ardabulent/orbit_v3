import { CheckCircle2, ChevronRight, Circle, CircleDashed } from "lucide-react";
import {
  buildSetupSteps,
  completedSteps,
  SETUP_STEP_COUNT,
  type SetupStepState,
  type SetupTarget,
} from "@/education/setupWizard";
import { useSetupStatus } from "@/education/useSetupStatus";

const STATE_TEXT: Record<SetupStepState, string> = {
  done: "Tamam",
  partial: "Eksik var",
  todo: "Yapılacak",
};

function StateIcon({ state }: { state: SetupStepState }) {
  if (state === "done")
    return <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />;
  if (state === "partial")
    return <CircleDashed className="h-5 w-5 text-amber-600" aria-hidden />;
  return <Circle className="h-5 w-5 text-slate-300" aria-hidden />;
}

/**
 * Ayarlar → Kurulum (K2a, 2026-12-07). On adım, her biri gerçek durumu
 * okur; düğme ilgili sayfayı açar. Yalnız yönetici; sayımlar sunucuda
 * (`organization_setup_status`).
 */
export function SetupWizardSection({
  onGo,
}: {
  onGo: (target: SetupTarget) => void;
}) {
  const query = useSetupStatus();
  const steps = query.data ? buildSetupSteps(query.data) : [];
  const done = completedSteps(steps);

  return (
    <>
      <h2 className="font-display text-[18px] font-extrabold text-slate-900">
        Kurulum
      </h2>
      <p className="mt-1 text-[11px] leading-5 text-slate-500">
        Kurumu sırayla kurun. Her adım kurumdaki gerçek durumu okur; bir şey
        ekledikçe kendiliğinden ilerler.
      </p>

      {query.isLoading ? (
        <p className="mt-5 text-[12px] text-slate-500">Yükleniyor…</p>
      ) : query.isError ? (
        <p role="alert" className="mt-5 text-[12px] text-rose-700">
          Kurulum durumu okunamadı. Sayfayı yenileyip tekrar deneyin.
        </p>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-3">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={SETUP_STEP_COUNT}
              aria-valuenow={done}
              aria-label="Kurulum ilerlemesi"
            >
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${(done / SETUP_STEP_COUNT) * 100}%` }}
              />
            </div>
            <span className="text-[12px] font-bold text-slate-700">
              {done}/{SETUP_STEP_COUNT}
            </span>
          </div>
          <ol className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {steps.map((step, index) => (
              <li
                key={step.id}
                className="flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap"
              >
                <StateIcon state={step.state} />
                <div className="min-w-0 flex-1 basis-[calc(100%-2.75rem)] sm:basis-auto">
                  <p className="text-[13px] font-bold text-slate-800">
                    {index + 1}. {step.title}
                    <span className="sr-only"> — {STATE_TEXT[step.state]}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">{step.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onGo(step.target)}
                  className={`ml-8 inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-3 text-[11px] font-bold transition sm:ml-0 ${
                    step.state === "done"
                      ? "border border-slate-200 text-slate-600 hover:bg-slate-50"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  {step.action}
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
