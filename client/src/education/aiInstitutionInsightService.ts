import { supabase } from "@/lib/supabaseClient";
import { AI_INSIGHT_ERROR_TEXT, invokeAiFunction } from "./aiInsightService";

/**
 * Yapay zekâ kurum profil analizi (6.6 / YZ2, 2026-12-13).
 *
 * Kurallar sunucuda: analizi `ai-institution-insight` yazar (tek kurumun
 * adsız toplamları, ödeme verisi yok, kurum tavanı, 7 gün önbellek, günde bir
 * yenileme); okumayı RLS süzer (yalnız yönetici, özellik açıkken). Burada
 * yalnız çağrılır.
 */

export type InstitutionInsightPriority = { baslik: string; neden: string };

export type InstitutionInsight = {
  id: string;
  createdAt: string;
  /** Anahtar tanımlı değilken kuralla yazılmış örnek mi? */
  placeholder: boolean;
  ozet: string;
  gucluYanlar: string[];
  oncelikler: InstitutionInsightPriority[];
  oneriler: string[];
};

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/** Sunucudan gelen satırı savunmacı okur; biçimi bozuksa `null`. */
export function readInstitutionInsight(
  row: unknown
): InstitutionInsight | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const content = (r.content ?? {}) as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof content.ozet !== "string") {
    return null;
  }
  const oncelikler = Array.isArray(content.oncelikler)
    ? content.oncelikler.flatMap(item => {
        const p = (item ?? {}) as Record<string, unknown>;
        return typeof p.baslik === "string" && typeof p.neden === "string"
          ? [{ baslik: p.baslik, neden: p.neden }]
          : [];
      })
    : [];
  return {
    id: r.id,
    createdAt: String(r.created_at ?? ""),
    placeholder: r.model === "yer-tutucu",
    ozet: content.ozet,
    gucluYanlar: strings(content.gucluYanlar),
    oncelikler,
    oneriler: strings(content.oneriler),
  };
}

export async function loadInstitutionInsight(
  organizationId: string
): Promise<InstitutionInsight | null> {
  const { data, error } = await supabase
    .from("ai_institution_insights")
    .select("id, created_at, model, content")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error("Kurum analizi okunamadı.", { cause: error });
  }
  return readInstitutionInsight(data);
}

export const AI_INSTITUTION_ERROR_TEXT: Record<string, string> = {
  ...AI_INSIGHT_ERROR_TEXT,
  not_admin: "Kurum analizini yalnız kurumun yöneticisi hazırlayabilir.",
  not_enough_data:
    "Analiz için henüz yeterli veri yok. Son dört haftada deneme sonucu ya da yoklama girildiğinde yeniden deneyin.",
};

export function requestInstitutionInsight(
  organizationId: string,
  refresh = false
): Promise<"created" | "cached" | "from_pool"> {
  return invokeAiFunction(
    "ai-institution-insight",
    { organizationId, refresh },
    AI_INSTITUTION_ERROR_TEXT
  );
}
