import { type ReactNode, useState } from "react";
import {
  OPTION_LETTERS,
  type SimilarQuestion,
  stepLabel,
} from "@/education/aiSimilarQuestionsService";

/**
 * Tek benzer soru: basamak etiketi (kurum sorusunda Kolay/Orta/Zor), seçenekler, "Cevabı göster". Defterdeki
 * benzer sorular, favoriler ve bildirilen sorular listesi aynı kartı kullanır.
 */
export function SimilarQuestionItem({
  index,
  question,
  notice,
  footer,
}: {
  index: number;
  question: SimilarQuestion;
  /** Sorunun üstünde gösterilecek not (ör. "hatalı bildirildi"). */
  notice?: ReactNode;
  /** Sorunun altındaki düğmeler (favori, zorluk, hata bildir). */
  footer?: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      {notice}
      <p className="whitespace-pre-line text-[12px] font-semibold leading-5 text-slate-800">
        {stepLabel(question) ? (
          <span className="mr-1.5 inline-block rounded bg-violet-50 px-1.5 py-0.5 align-middle text-[10px] font-bold text-violet-700">
            {stepLabel(question)}
          </span>
        ) : null}
        {index + 1}. {question.soru}
      </p>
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
      {footer}
    </li>
  );
}
