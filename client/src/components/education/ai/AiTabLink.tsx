import { ArrowRight, Sparkles } from "lucide-react";
import { useAiTab } from "./aiTab";

/**
 * Eski yapay zekâ kartlarının yerindeki bağlantı (2026-12-23, kurum sahibi:
 * "yeni sekmeye götüren bağlantı olsun"). Sekme görünmüyorsa hiçbir şey
 * çizilmez.
 */
export function AiTabLink({
  text,
  studentId,
  className = "",
}: {
  text: string;
  studentId?: string;
  className?: string;
}) {
  const ai = useAiTab();
  if (!ai.visible) return null;
  return (
    <button
      type="button"
      onClick={() => ai.open(studentId)}
      className={`flex w-full items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50/60 px-4 py-3 text-left transition hover:border-violet-300 hover:bg-violet-50 ${className}`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-600 text-white">
        <Sparkles className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold text-slate-900">
          {text}
        </span>
        <span className="block text-[11px] text-slate-500">
          Yapay Zekâ sekmesinde
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-violet-600" aria-hidden />
    </button>
  );
}
