import { TriangleAlert } from "lucide-react";

/**
 * "Yapay zekâ hata yapabilir" notu (kurum sahibi, 2026-12-24): yapay zekânın
 * yazdığı her çıktının yanında aynı görünümle durur. Ek cümle bağlama göre
 * değişir (öğrenciye "öğretmenine sor", yöneticiye "raporlarla karşılaştır").
 */
export const AI_CAUTION_TEXT = "Yapay zekâ hata yapabilir; kontrol edin.";

export function AiCaution({
  detail,
  compact = false,
}: {
  detail?: string;
  compact?: boolean;
}) {
  return (
    <p
      role="note"
      className={`flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 ${
        compact ? "px-2 py-1 text-[11px]" : "px-3 py-2 text-[12px]"
      }`}
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>
        <strong className="font-bold">{AI_CAUTION_TEXT}</strong>
        {detail ? ` ${detail}` : null}
      </span>
    </p>
  );
}
