import { useState } from "react";
import { Sparkles } from "lucide-react";
import { AI_UNAVAILABLE_TEXT, aiPreviewVisible } from "./aiUnavailable";

/**
 * Yanlış defterindeki soruya benzer soru üretme (GH4 = eski YZ0): en çok
 * 3 soru. Yalnız arayüz; basınca kullanılamadığını kaydın içinde söyler.
 */
export function AiSimilarQuestions() {
  const [asked, setAsked] = useState(false);
  // Gerçek kurumda çizilmez (2026-12-11 envanteri); bkz. aiPreviewVisible.
  if (!aiPreviewVisible()) return null;
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setAsked(true)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Benzer soru üret (en çok 3)
      </button>
      {asked ? (
        <p
          role="status"
          className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900"
        >
          {AI_UNAVAILABLE_TEXT}
        </p>
      ) : null}
    </div>
  );
}
