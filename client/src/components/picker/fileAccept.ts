/**
 * Bırakılan dosya alanın `accept` listesine uyuyor mu (2026-12-23)?
 *
 * Dosya penceresi türü kendisi süzer, sürükle-bırak süzmez; bu yüzden
 * bırakılan dosyalar aynı kurala burada vurulur. Kurallar tarayıcıdaki gibi:
 * ".xlsx" uzantı, "image/*" tür ailesi, "text/csv" tam tür. Liste boşsa her
 * dosya uyar. Dosyanın asıl denetimi (boyut, içerik) çağıranda kalır.
 */
export function matchesAccept(
  file: Pick<File, "name" | "type">,
  accept: string | undefined
): boolean {
  const rules = (accept ?? "")
    .split(",")
    .map(rule => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return rules.some(rule => {
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}
