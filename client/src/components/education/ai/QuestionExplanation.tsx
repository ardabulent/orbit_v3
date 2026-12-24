import type { Explanation } from "@/education/questionExplainService";
import { AiCaution } from "./AiCaution";

/**
 * "Anlamadım" açıklaması (C3, 2026-12-24): yapay zekânın çözümü basit,
 * adım adım anlattığı kutu. Yanında "Yapay zekâ hata yapabilir" notu durur.
 */
export function QuestionExplanation({
  explanation,
}: {
  explanation: Explanation;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-sky-100 bg-sky-50/70 p-2.5">
      <p className="text-[11px] font-extrabold text-sky-900">
        Adım adım anlatım
      </p>
      <ol className="list-decimal space-y-1 pl-4 text-[12px] leading-5 text-slate-800">
        {explanation.adimlar.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
      {explanation.ipucu ? (
        <p className="text-[11px] leading-4 text-sky-900">
          <strong className="font-bold">İpucu:</strong> {explanation.ipucu}
        </p>
      ) : null}
      <AiCaution compact detail="Anlamadığın yeri öğretmenine sor." />
    </div>
  );
}
