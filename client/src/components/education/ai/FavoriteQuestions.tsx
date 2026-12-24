import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Star } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import {
  type FavoriteQuestion,
  loadFavoriteQuestions,
} from "@/education/questionPoolFeedbackService";
import { educationKeys } from "@/education/queries/educationKeys";
import { PoolQuestionActions } from "./PoolQuestionActions";
import { SimilarQuestionItem } from "./SimilarQuestionItem";

/**
 * Favori sorular (C2, 2026-12-24). Kurum sahibi: favoriler Yanlış Defteri'nde
 * ayrı bölüm; öğrenci ve öğretmen kullanır. Öğrencide defterin üstünde,
 * öğretmen ve yöneticide (defter sekmeleri yok) Yapay Zekâ sayfasında.
 * Yalnız kişinin kendi favorileri; favori yoksa öğrencide hiç çizilmez.
 */
export function FavoriteQuestions({
  variant,
}: {
  variant: "student" | "staff";
}) {
  const { identity } = useAuth();
  const userId = identity?.userId ?? "";
  const [open, setOpen] = useState(variant === "staff");

  const favorites = useQuery({
    queryKey: educationKeys.favoriteQuestions(userId),
    queryFn: () => loadFavoriteQuestions(userId),
    enabled: userId !== "",
  });

  const rows = favorites.data ?? [];
  if (variant === "student" && rows.length === 0) return null;

  return (
    <section className="rounded-2xl border border-amber-100 bg-amber-50/40 p-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="flex w-full items-center gap-2 text-left"
      >
        <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden />
        <span className="flex-1 text-[13px] font-extrabold text-slate-900">
          Favori sorular{rows.length > 0 ? ` (${rows.length})` : ""}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden />
        )}
      </button>
      {open ? (
        <div className="mt-3">
          {favorites.isPending ? (
            <p className="text-[11px] text-slate-500">Yükleniyor…</p>
          ) : favorites.isError ? (
            <p role="alert" className="text-[11px] text-rose-600">
              {favorites.error.message}
            </p>
          ) : rows.length === 0 ? (
            <p className="text-[12px] text-slate-600">
              Henüz favori soru yok. Yanlış Defteri'ndeki benzer soruların
              altındaki yıldızla ekleyebilirsiniz.
            </p>
          ) : (
            <ol className="space-y-3">
              {rows.map((row, index) => (
                <FavoriteItem key={row.itemId} row={row} index={index} />
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </section>
  );
}

function FavoriteItem({
  row,
  index,
}: {
  row: FavoriteQuestion;
  index: number;
}) {
  return (
    <SimilarQuestionItem
      index={index}
      question={row.question}
      notice={
        row.status !== "active" ? (
          <p className="mb-2 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] font-semibold leading-4 text-amber-900">
            {row.status === "hidden"
              ? "Bu soru hatalı bildirildi; inceleniyor."
              : "Bu soru havuzdan kaldırıldı."}
          </p>
        ) : null
      }
      footer={
        <PoolQuestionActions
          itemId={row.itemId}
          feedback={{
            favorite: true,
            difficulty: null,
            reported: false,
            confused: false,
          }}
          canRate={false}
          hidden={row.status !== "active"}
        />
      }
    />
  );
}
