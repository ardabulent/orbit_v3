/**
 * Net kuralının yardımcıları (2026-12-02). Hiçbir modüle bağımlı değil:
 * servisler arasında içe aktarma döngüsü kurmasın.
 */

/**
 * Sınav netli mi? `net_penalty` boş değilse evet — 0 dahil ("yanlış
 * götürmez"). ⚠️ `exam.netPenalty ? …` yazılmaz: 0 yanlışlıkla tek puanlı
 * sınav sayılır (2026-12-02'de bütün kullanımlar buna geçti).
 */
export function isNetExam(
  penalty: number | null | undefined
): penalty is number {
  return penalty !== null && penalty !== undefined;
}

/** Netli sınavın kısa türü: "LGS", "YKS" ya da "Kurum içi". */
export function netKindLabel(penalty: number): string {
  if (penalty === 0) return "Kurum içi";
  return penalty === 3 ? "LGS" : "YKS";
}

/** Net tablosunun açıklamasındaki kural cümlesi. */
export function netRuleText(penalty: number): string {
  return penalty > 0
    ? `${penalty} yanlış 1 doğruyu götürür`
    : "yanlış doğruyu götürmez";
}
