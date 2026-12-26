import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  loadPoolTopicReview,
  POOL_REVIEW_REASON_TEXT,
  poolTopicReviewKey,
  type PoolReviewItem,
  type PoolReviewReason,
  resolvePoolTopicReview,
} from "@/education/curriculumReviewService";
import { SimilarQuestionItem } from "../ai/SimilarQuestionItem";

type Action = "move" | "keep" | "archive";

const ACTION_DONE: Record<Action, string> = {
  move: "yeni konuya taşındı",
  keep: "olduğu gibi bırakıldı",
  archive: "arşivlendi",
};

const GROUP_HELP: Record<PoolReviewReason, string> = {
  tasindi:
    "Bu soruların konusu yeni programda kalktı ve yerine bir konu geldi. Önerimiz: yeni konuya taşıyın.",
  kalkti:
    "Bu soruların konusu kalktı. Önerimiz: arşivleyin. Havuz gerektiğinde yeni konulardan soru üretir.",
  degisti:
    "Bu soruların konusunun kapsamı değişti. Soruya bakıp kalsın ya da arşivleyin; arşivlenen sorunun yerine gerektiğinde yenisi üretilir.",
};

/**
 * Konusu değişen havuz soruları (yönetici, PR D, 2026-12-24). Kurum sahibi:
 * havuz denetimi öneridir; yapay zekâ kendi başına silmez. Liste boşsa hiç
 * görünmez. Yetki SQL'de (`pool_topic_review`, `resolve_pool_topic_review`).
 */
export function PoolTopicReview({
  organizationId,
}: {
  organizationId: string;
}) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const list = useQuery({
    queryKey: poolTopicReviewKey(organizationId),
    queryFn: () => loadPoolTopicReview(organizationId),
    enabled: organizationId !== "",
  });

  const resolve = useMutation({
    mutationFn: ({ ids, action }: { ids: string[]; action: Action }) =>
      resolvePoolTopicReview(ids, action),
    onSuccess: (count, { action }) => {
      setMessage(`${count} soru ${ACTION_DONE[action]}.`);
      return queryClient.invalidateQueries({
        queryKey: ["education", "questionPool"],
      });
    },
  });

  const rows = list.data ?? [];
  if (list.isError) {
    return (
      <p role="alert" className="text-[12px] font-semibold text-rose-700">
        {list.error.message}
      </p>
    );
  }
  if (rows.length === 0 && !message) return null;

  const groups = (["tasindi", "kalkti", "degisti"] as const)
    .map(reason => [reason, rows.filter(row => row.reason === reason)] as const)
    .filter(([, items]) => items.length > 0);

  const run = (ids: string[], action: Action) => {
    setMessage(null);
    resolve.mutate({ ids, action });
  };

  return (
    <section
      aria-labelledby="havuz-konu-degisen"
      className="grid gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
    >
      <h2
        id="havuz-konu-degisen"
        className="text-[14px] font-extrabold text-slate-900"
      >
        Konusu değişen sorular{rows.length ? ` (${rows.length})` : ""}
      </h2>
      {message ? (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800"
        >
          {message}
        </p>
      ) : null}
      {resolve.isError ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {resolve.error.message}
        </p>
      ) : null}

      {groups.map(([reason, items]) => (
        <div key={reason} className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[13px] font-extrabold text-slate-900">
              {POOL_REVIEW_REASON_TEXT[reason]} ({items.length})
            </h3>
            {reason === "tasindi" ? (
              <Button
                type="button"
                size="sm"
                disabled={resolve.isPending}
                onClick={() =>
                  run(
                    items.map(item => item.itemId),
                    "move"
                  )
                }
              >
                Hepsini taşı
              </Button>
            ) : null}
            {reason === "kalkti" ? (
              <Button
                type="button"
                size="sm"
                disabled={resolve.isPending}
                onClick={() =>
                  run(
                    items.map(item => item.itemId),
                    "archive"
                  )
                }
              >
                Hepsini arşivle
              </Button>
            ) : null}
          </div>
          <p className="text-[12px] text-slate-600">{GROUP_HELP[reason]}</p>
          <ul className="grid gap-2">
            {items.map((item, index) => (
              <ReviewRow
                key={item.itemId}
                index={index}
                item={item}
                pending={resolve.isPending}
                onAction={action => run([item.itemId], action)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function ReviewRow({
  index,
  item,
  pending,
  onAction,
}: {
  index: number;
  item: PoolReviewItem;
  pending: boolean;
  onAction: (action: Action) => void;
}) {
  const notice = (
    <p className="mb-1.5 break-words text-[11px] font-semibold text-slate-600">
      Konu: {item.topicLabel}
      {item.targetLabel ? ` → ${item.targetLabel}` : ""}
      {item.hidden ? " · gizli (öğrenciler hatalı bildirdi)" : ""}
    </p>
  );
  const footer = (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {item.reason === "tasindi" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => onAction("move")}
        >
          Yeni konuya taşı
        </Button>
      ) : null}
      {item.reason === "degisti" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => onAction("keep")}
        >
          Kalsın
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => onAction("archive")}
      >
        Arşivle
      </Button>
    </div>
  );
  if (!item.question) {
    return (
      <li className="rounded-lg border border-slate-200 bg-white p-3">
        {notice}
        <p className="text-[12px] text-slate-500">Soru metni okunamadı.</p>
        {footer}
      </li>
    );
  }
  return (
    <SimilarQuestionItem
      index={index}
      question={item.question}
      notice={notice}
      footer={footer}
    />
  );
}
