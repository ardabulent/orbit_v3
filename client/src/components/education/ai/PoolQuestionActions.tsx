import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flag, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type Difficulty,
  DIFFICULTY_LABEL,
  type PoolFeedback,
  reportQuestion,
  setQuestionDifficulty,
  setQuestionFavorite,
} from "@/education/questionPoolFeedbackService";

const REASON_MAX = 300;

/**
 * Bir havuz sorusunun altındaki düğmeler (C2, 2026-12-24): favori, zorluk
 * ("Bu soru nasıldı?") ve hata bildir. İki farklı öğrenci bildirince soru
 * gizlenir ve öğretmene, yöneticiye bildirim gider (SQL).
 */
export function PoolQuestionActions({
  itemId,
  feedback,
  canRate,
  hidden,
}: {
  itemId: string;
  feedback: PoolFeedback | undefined;
  /** Zorluk ve hata bildirimi: soruyu çözen öğrenci. */
  canRate: boolean;
  hidden: boolean;
}) {
  const queryClient = useQueryClient();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: ["education", "questionPool"],
    });

  const favorite = useMutation({
    mutationFn: (next: boolean) => setQuestionFavorite(itemId, next),
    onSuccess: next => {
      setMessage(next ? "Favorilere eklendi." : "Favorilerden çıkarıldı.");
      return refresh();
    },
  });
  const difficulty = useMutation({
    mutationFn: (level: Difficulty | null) =>
      setQuestionDifficulty(itemId, level),
    onSuccess: () => {
      setMessage("Teşekkürler, kaydedildi.");
      return refresh();
    },
  });
  const report = useMutation({
    mutationFn: () => reportQuestion(itemId, reason),
    onSuccess: () => {
      setReporting(false);
      setReason("");
      setMessage("Bildirdin, teşekkürler. Öğretmenin inceleyecek.");
      return refresh();
    },
  });

  const isFavorite = feedback?.favorite === true;
  const error = favorite.error ?? difficulty.error ?? report.error;
  const busy = favorite.isPending || difficulty.isPending || report.isPending;

  return (
    <div className="mt-2 space-y-2 border-t border-slate-100 pt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={isFavorite}
          disabled={busy}
          onClick={() => favorite.mutate(!isFavorite)}
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold disabled:opacity-50 ${
            isFavorite
              ? "border-amber-300 bg-amber-50 text-amber-800"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Star
            className={`h-3.5 w-3.5 ${isFavorite ? "fill-amber-400" : ""}`}
            aria-hidden
          />
          {isFavorite ? "Favorimde" : "Favorilere ekle"}
        </button>
        {canRate && !hidden ? (
          feedback?.reported ? (
            <span className="text-[11px] font-semibold text-slate-500">
              Hatalı bildirdin
            </span>
          ) : (
            <button
              type="button"
              aria-expanded={reporting}
              disabled={busy}
              onClick={() => setReporting(value => !value)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden />
              Hatalı bildir
            </button>
          )
        ) : null}
      </div>

      {canRate ? (
        <div
          role="group"
          aria-label="Bu soru nasıldı?"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold text-slate-500">
            Bu soru nasıldı?
          </span>
          {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map(level => {
            const chosen = feedback?.difficulty === level;
            return (
              <button
                key={level}
                type="button"
                aria-pressed={chosen}
                disabled={busy}
                onClick={() => difficulty.mutate(chosen ? null : level)}
                className={`h-7 rounded-full border px-2.5 text-[11px] font-bold disabled:opacity-50 ${
                  chosen
                    ? "border-violet-300 bg-violet-100 text-violet-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {DIFFICULTY_LABEL[level]}
              </button>
            );
          })}
        </div>
      ) : null}

      {reporting ? (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <label className="grid gap-1 text-[11px] font-semibold text-slate-700">
            Ne yanlış? (isteğe bağlı)
            <textarea
              value={reason}
              maxLength={REASON_MAX}
              rows={2}
              onChange={event => setReason(event.target.value)}
              placeholder="Örn. doğru cevap C olmalı, çözümde işlem hatası var"
              className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[12px] font-normal text-slate-800"
            />
          </label>
          <p className="text-[10px] leading-4 text-slate-500">
            Adını ya da başka kişisel bilgi yazma. İki öğrenci bildirirse soru
            gizlenir ve öğretmen inceler.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => report.mutate()}
            >
              {report.isPending ? "Gönderiliyor…" : "Bildir"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setReporting(false);
                setReason("");
              }}
            >
              Vazgeç
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-[11px] text-rose-600">
          {error.message}
        </p>
      ) : message ? (
        <p role="status" className="text-[11px] text-slate-500">
          {message}
        </p>
      ) : null}
    </div>
  );
}
