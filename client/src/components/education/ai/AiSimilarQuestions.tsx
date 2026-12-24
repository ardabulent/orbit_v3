import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { loadAiInsightsEnabled } from "@/education/aiInsightService";
import {
  loadSimilarQuestions,
  OPTION_LETTERS,
  requestSimilarQuestions,
  SIMILAR_DAILY_LIMIT,
  type SimilarQuestion,
  SIMILAR_STEP_LABEL,
} from "@/education/aiSimilarQuestionsService";
import { educationKeys } from "@/education/queries/educationKeys";
import { AiCaution } from "./AiCaution";
import { AI_UNAVAILABLE_TEXT, aiPreviewVisible } from "./aiUnavailable";

/**
 * Yanlış defterindeki soruya benzer soru (6.6 / YZ3, 2026-12-13).
 *
 * Kurum sahibi: soruları yapay zekâ yazar, en çok 3; fotoğraf yalnız uyarı
 * görülüp onaylanırsa gider (fotoğrafta ad olmamalı); öğrenci günde en çok 5
 * kez üretir. Üretme yalnız kaydın sahibine; soruları defteri gören herkes
 * görür. Kurallar sunucuda; buradaki düğme gizlemeleri yalnız deneyimdir.
 *
 * Veritabanısız yerelde ve özelliğin kapalı olduğu demo sitesinde eski
 * önizleme (GH4) çizilir.
 */

export function AiSimilarQuestions({
  entryId,
  hasPhoto,
  canGenerate,
}: {
  entryId: string;
  hasPhoto: boolean;
  canGenerate: boolean;
}) {
  if (isDemoMode) return <SimilarPreview />;
  return (
    <LiveSimilarQuestions
      entryId={entryId}
      hasPhoto={hasPhoto}
      canGenerate={canGenerate}
    />
  );
}

/** GH4 önizlemesi: yalnız demo sitesinde ve veritabanısız yerelde. */
function SimilarPreview() {
  const [asked, setAsked] = useState(false);
  if (!aiPreviewVisible()) return null;
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setAsked(true)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Benzer soru üret (3 basamak)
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

function LiveSimilarQuestions({
  entryId,
  hasPhoto,
  canGenerate,
}: {
  entryId: string;
  hasPhoto: boolean;
  canGenerate: boolean;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const [open, setOpen] = useState(false);

  const enabled = useQuery({
    queryKey: educationKeys.aiInsightsEnabled(organizationId),
    queryFn: () => loadAiInsightsEnabled(organizationId),
    enabled: organizationId !== "",
    staleTime: 5 * 60 * 1000,
  });

  if (enabled.data !== true) {
    return enabled.isPending ? null : <SimilarPreview />;
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Benzer sorular
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
      {open ? (
        <SimilarPanel
          entryId={entryId}
          hasPhoto={hasPhoto}
          canGenerate={canGenerate}
        />
      ) : null}
    </div>
  );
}

function SimilarPanel({
  entryId,
  hasPhoto,
  canGenerate,
}: {
  entryId: string;
  hasPhoto: boolean;
  canGenerate: boolean;
}) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [sendPhoto, setSendPhoto] = useState(false);

  const questions = useQuery({
    queryKey: educationKeys.similarQuestions(entryId),
    queryFn: () => loadSimilarQuestions(entryId),
  });
  const generate = useMutation({
    mutationFn: (includePhoto: boolean) =>
      requestSimilarQuestions(entryId, includePhoto),
    onSuccess: () => {
      setConfirming(false);
      setSendPhoto(false);
      return queryClient.invalidateQueries({
        queryKey: educationKeys.similarQuestions(entryId),
      });
    },
  });

  if (questions.isPending) {
    return <p className="mt-2 text-[11px] text-slate-500">Yükleniyor…</p>;
  }
  const data = questions.data;
  const error = questions.error ?? generate.error;

  return (
    <div className="mt-2 space-y-3 rounded-xl border border-violet-100 bg-violet-50/40 p-3">
      {data ? (
        <>
          <ol className="space-y-3">
            {data.sorular.map((question, index) => (
              <SimilarQuestionItem
                key={`${data.id}-${index}`}
                index={index}
                question={question}
              />
            ))}
          </ol>
          <AiCaution
            compact
            detail="Sorular yapay zekâ tarafından yazıldı; emin olamadığında öğretmenine sor."
          />
          {data.fromPool ? (
            <p className="text-[10px] leading-4 text-slate-500">
              Bu sorular kurumundaki soru havuzundan geldi: aynı konuda başka
              bir öğrenci için yazılmış ve ikinci kontrolden geçmiş sorular.
              Günlük üretim hakkından düşmedi.
            </p>
          ) : null}
          {data.placeholder ? (
            <p className="text-[10px] text-slate-500">
              Yer tutucu: yapay zekâ henüz bağlanmadı; bu metin kuralla yazıldı.
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-[12px] text-slate-600">
          {canGenerate
            ? "Bu soruya benzer 3 yeni soru hazırlanabilir: aynı kalıp, farklı bağlam, bir adım zor."
            : "Bu kayıt için henüz benzer soru hazırlanmadı."}
        </p>
      )}

      {canGenerate && !confirming ? (
        <Button
          type="button"
          size="sm"
          variant={data ? "outline" : "default"}
          disabled={generate.isPending}
          onClick={() => setConfirming(true)}
        >
          <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
          {data ? "Yeni sorular üret" : "Benzer soru üret"}
        </Button>
      ) : null}

      {canGenerate && confirming ? (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-950">
          <p>
            Dersin, konun ve notun yapay zekâ hizmetine (Anthropic, yurt dışı)
            gönderilir; adın ve numaran gönderilmez. Günde en çok{" "}
            {SIMILAR_DAILY_LIMIT} kez üretebilirsin. Kurumunun soru havuzunda bu
            konuda görmediğin sorular varsa önce onlar gelir; bu durumda hiçbir
            şey gönderilmez ve hakkından düşmez.
          </p>
          {hasPhoto ? (
            <label className="flex items-start gap-2 font-semibold">
              <input
                type="checkbox"
                className="mt-1"
                checked={sendPhoto}
                onChange={event => setSendPhoto(event.target.checked)}
              />
              <span>
                Fotoğrafı da gönder. Fotoğrafta adın, numaran, okulunun adı ya
                da yüzün olmadığını kontrol ettim.
              </span>
            </label>
          ) : (
            // Kurum sahibi 2026-12-23: "soru görseli eklerseler daha verimli
            // çalışır" uyarısı.
            <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800">
              Bu soruda fotoğraf yok. Sorunun fotoğrafını eklersen benzer
              sorular daha isabetli olur.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={generate.isPending}
              onClick={() => generate.mutate(hasPhoto && sendPhoto)}
            >
              {generate.isPending ? "Hazırlanıyor…" : "Gönder ve üret"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={generate.isPending}
              onClick={() => {
                setConfirming(false);
                setSendPhoto(false);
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
      ) : null}
    </div>
  );
}

function SimilarQuestionItem({
  index,
  question,
}: {
  index: number;
  question: SimilarQuestion;
}) {
  const [shown, setShown] = useState(false);
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="whitespace-pre-line text-[12px] font-semibold leading-5 text-slate-800">
        {question.basamak ? (
          <span className="mr-1.5 inline-block rounded bg-violet-50 px-1.5 py-0.5 align-middle text-[10px] font-bold text-violet-700">
            {SIMILAR_STEP_LABEL[question.basamak]}
          </span>
        ) : null}
        {index + 1}. {question.soru}
      </p>
      {question.dogrulandi === false ? (
        <p
          role="note"
          className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[10px] font-semibold leading-4 text-amber-800"
        >
          İkinci kontrolde yapay zekâ bu soruya farklı bir cevap buldu; soru ya
          da cevap hatalı olabilir. Öğretmenine sor.
        </p>
      ) : null}
      <ul className="mt-2 space-y-1 text-[12px] text-slate-700">
        {question.secenekler.map((option, i) => {
          const letter = OPTION_LETTERS[i];
          const correct = shown && letter === question.dogru;
          return (
            <li
              key={letter}
              className={`break-words rounded px-1.5 py-0.5 ${
                correct ? "bg-emerald-50 font-bold text-emerald-800" : ""
              }`}
            >
              {letter}) {option}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setShown(value => !value)}
        className="mt-2 text-[11px] font-bold text-violet-700 hover:underline"
      >
        {shown ? "Cevabı gizle" : "Cevabı göster"}
      </button>
      {shown ? (
        <p className="mt-1 whitespace-pre-line text-[11px] leading-5 text-slate-600">
          <span className="font-bold text-emerald-700">
            Doğru cevap: {question.dogru}.
          </span>{" "}
          {question.cozum}
        </p>
      ) : null}
    </li>
  );
}
