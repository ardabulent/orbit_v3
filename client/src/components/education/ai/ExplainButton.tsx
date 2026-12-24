import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HelpCircle } from "lucide-react";
import { explainQuestion } from "@/education/questionExplainService";

/**
 * "Anlamadım" düğmesi (C3, 2026-12-24): soruyu çözen öğrencinin. Basınca
 * işaret yazılır; açıklama soruya kayıtlıysa o gösterilir, yoksa yapay zekâ
 * hazırlar (günde en çok 10 yeni). Kural sunucuda; burası yalnız deneyim.
 */
export function ExplainButton({
  itemId,
  retry,
}: {
  itemId: string;
  /** Daha önce basıldı ama açıklama yok (ör. hazırlanamadı). */
  retry: boolean;
}) {
  const queryClient = useQueryClient();
  const explain = useMutation({
    mutationFn: () => explainQuestion(itemId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["education", "questionPool"],
      }),
  });

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={explain.isPending}
        onClick={() => explain.mutate()}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden />
        {explain.isPending
          ? "Anlatım hazırlanıyor…"
          : retry
            ? "Anlatımı yeniden dene"
            : "Anlamadım, daha basit anlat"}
      </button>
      {explain.error ? (
        <p role="alert" className="text-[11px] text-rose-600">
          {explain.error.message}
        </p>
      ) : null}
    </div>
  );
}
