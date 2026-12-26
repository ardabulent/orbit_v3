import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import {
  loadPoolCounts,
  loadPoolItems,
  managePoolQuestions,
  POOL_FILTER_LABEL,
  type PoolDecision,
  type PoolFilter,
  type PoolItem,
} from "@/education/questionPoolAdminService";
import { DIFFICULTY_LABEL } from "@/education/questionPoolFeedbackService";
import { SimilarQuestionItem } from "../ai/SimilarQuestionItem";
import { PageHeader } from "../shared";
import { PoolImportPanel } from "./PoolImportPanel";
import { PoolTopicReview } from "./PoolTopicReview";

/**
 * Soru Havuzu sekmesi (yönetici, 2026-12-24). Kurum sahibi: havuzu görme,
 * toplu soru ekleme, soru onaylama; öğrencilerin hatalı bildirdiği sorular da
 * burada. Kararlar: Excel şablonu; yönetici onayı yeter.
 *
 * Süzgeçler: Yayında · Onay bekleyen · Bildirilen · Arşiv. Soru silinmez.
 * Konusu kalkan, taşınan ya da kapsamı değişen sorular üstte ayrı listede
 * (PR D, 2026-12-24).
 * Yetki SQL'de; menüde yalnız yöneticide ve yapay zekâ açıkken görünür.
 */

const DECISION_TEXT: Record<PoolDecision, string> = {
  approve: "onaylandı ve öğrencilere açıldı",
  archive: "arşivlendi",
  restore: "yayına alındı",
};

export function QuestionPoolPage() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<PoolFilter>("active");
  const [page, setPage] = useState(0);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const counts = useQuery({
    queryKey: ["education", "questionPool", "counts", { organizationId }],
    queryFn: () => loadPoolCounts(organizationId),
    enabled: organizationId !== "",
  });
  const items = useQuery({
    queryKey: [
      "education",
      "questionPool",
      "items",
      { organizationId, filter, page },
    ],
    queryFn: () => loadPoolItems(organizationId, filter, page),
    enabled: organizationId !== "",
  });

  const manage = useMutation({
    mutationFn: ({
      ids,
      decision,
    }: {
      ids: string[];
      decision: PoolDecision;
    }) => managePoolQuestions(ids, decision),
    onSuccess: (count, { decision }) => {
      setMessage(`${count} soru ${DECISION_TEXT[decision]}.`);
      return queryClient.invalidateQueries({
        queryKey: ["education", "questionPool"],
      });
    },
  });

  const choose = (next: PoolFilter) => {
    setFilter(next);
    setPage(0);
    setMessage(null);
  };

  const rows = items.data?.rows ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Yapay zekâ"
        title="Soru Havuzu"
        description="Kurumunuzun soru havuzu: yapay zekânın yazıp doğruladığı ve sizin eklediğiniz sorular. Öğrenciler benzer soru istediğinde önce buradan alır."
      />
      <div className="mt-6 grid gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(POOL_FILTER_LABEL) as PoolFilter[]).map(key => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => choose(key)}
              className={`h-9 rounded-xl border px-3 text-[12px] font-bold ${
                filter === key
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {POOL_FILTER_LABEL[key]}
              {counts.data ? ` (${counts.data[key]})` : ""}
            </button>
          ))}
          <Button
            type="button"
            size="sm"
            variant={importing ? "outline" : "default"}
            className="ml-auto"
            onClick={() => setImporting(value => !value)}
          >
            {importing ? "Toplu eklemeyi kapat" : "Excel ile soru ekle"}
          </Button>
        </div>

        {importing ? (
          <PoolImportPanel
            organizationId={organizationId}
            onDone={count => {
              setImporting(false);
              choose("pending");
              void queryClient.invalidateQueries({
                queryKey: ["education", "questionPool"],
              });
              setMessage(
                `${count} soru eklendi. Onayladığınızda öğrencilere açılır.`
              );
            }}
          />
        ) : null}

        {message ? (
          <p
            role="status"
            className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800"
          >
            {message}
          </p>
        ) : null}
        {manage.error ? (
          <p role="alert" className="text-[12px] text-rose-600">
            {manage.error.message}
          </p>
        ) : null}

        <PoolTopicReview organizationId={organizationId} />

        {filter === "pending" && rows.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="flex-1 text-[12px] text-slate-600">
              Onay bekleyen sorular öğrencilere gösterilmez. Doğru olduklarını
              kontrol edip onaylayın.
            </p>
            <Button
              type="button"
              size="sm"
              disabled={manage.isPending}
              onClick={() =>
                manage.mutate({
                  ids: rows.map(row => row.id),
                  decision: "approve",
                })
              }
            >
              Bu sayfadakileri onayla ({rows.length})
            </Button>
          </div>
        ) : null}

        {items.isPending ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : items.isError ? (
          <p role="alert" className="text-[12px] text-rose-600">
            {items.error.message}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-500">
            {filter === "active"
              ? "Havuzda henüz yayında soru yok. Öğrenciler benzer soru istedikçe yapay zekânın doğruladığı sorular buraya eklenir; Excel ile kendi sorularınızı da ekleyebilirsiniz."
              : filter === "pending"
                ? "Onay bekleyen soru yok."
                : filter === "reported"
                  ? "Bildirilen soru yok. İki öğrenci aynı soruyu hatalı bildirirse soru gizlenir ve burada görünür."
                  : "Arşivde soru yok."}
          </p>
        ) : (
          <ol className="grid gap-3 lg:grid-cols-2">
            {rows.map((row, index) => (
              <PoolRow
                key={row.id}
                row={row}
                index={page * 30 + index}
                filter={filter}
                busy={manage.isPending}
                onDecide={decision =>
                  manage.mutate({ ids: [row.id], decision })
                }
              />
            ))}
          </ol>
        )}

        {page > 0 || items.data?.hasMore ? (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(value => value - 1)}
            >
              Önceki
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!items.data?.hasMore}
              onClick={() => setPage(value => value + 1)}
            >
              Sonraki
            </Button>
          </div>
        ) : null}
      </div>
    </>
  );
}

function PoolRow({
  row,
  index,
  filter,
  busy,
  onDecide,
}: {
  row: PoolItem;
  index: number;
  filter: PoolFilter;
  busy: boolean;
  onDecide: (decision: PoolDecision) => void;
}) {
  const rated = (
    Object.keys(DIFFICULTY_LABEL) as (keyof typeof DIFFICULTY_LABEL)[]
  ).filter(level => row.difficulty[level] > 0);
  return (
    <SimilarQuestionItem
      index={index}
      question={row.question}
      notice={
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
          <span className="font-bold text-slate-700">
            {row.topic ?? "Konusu belirsiz"}
          </span>
          <span>
            {row.source === "institution" ? "Kurum ekledi" : "Yapay zekâ yazdı"}
          </span>
          {row.favorites > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <Star
                className="h-3 w-3 fill-amber-400 text-amber-500"
                aria-hidden
              />
              {row.favorites}
            </span>
          ) : null}
          {rated.length > 0 ? (
            <span>
              {rated
                .map(
                  level => `${DIFFICULTY_LABEL[level]} ${row.difficulty[level]}`
                )
                .join(" · ")}
            </span>
          ) : null}
          {row.openReports > 0 ? (
            <span className="font-bold text-amber-800">
              {row.openReports} hata bildirimi
            </span>
          ) : null}
        </div>
      }
      footer={
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
          {filter === "pending" ? (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => onDecide("approve")}
            >
              Onayla
            </Button>
          ) : null}
          {filter === "reported" || filter === "archived" ? (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => onDecide("restore")}
            >
              {filter === "reported"
                ? "Soru doğru, yayına geri al"
                : "Yayına al"}
            </Button>
          ) : null}
          {filter !== "archived" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onDecide("archive")}
            >
              Arşivle
            </Button>
          ) : null}
        </div>
      }
    />
  );
}
