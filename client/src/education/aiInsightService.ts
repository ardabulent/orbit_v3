import { supabase } from "@/lib/supabaseClient";

/**
 * Yapay zekâ öğrenci profil analizi (6.6 / YZ1, 2026-12-12).
 *
 * Kurallar sunucuda: analizi `ai-student-insight` yazar (adsız veri, kurum
 * tavanı, 7 gün önbellek, günde bir yenileme); okumayı RLS süzer (özellik
 * kapalıysa kimse görmez, gizleneni öğrenci ve veli görmez); gizlemeyi
 * `set_student_ai_insight_hidden` denetler. Burada yalnız çağrılır.
 */

export type StudentInsightFocus = { konu: string; neden: string };

export type StudentInsight = {
  id: string;
  createdAt: string;
  hidden: boolean;
  /** Anahtar tanımlı değilken kuralla yazılmış örnek mi? */
  placeholder: boolean;
  ozet: string;
  gucluYanlar: string[];
  calisilacaklar: StudentInsightFocus[];
  haftalikPlan: string[];
};

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/** Sunucudan gelen satırı savunmacı okur; biçimi bozuksa `null`. */
export function readStudentInsight(row: unknown): StudentInsight | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const content = (r.content ?? {}) as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof content.ozet !== "string") {
    return null;
  }
  const focus = Array.isArray(content.calisilacaklar)
    ? content.calisilacaklar.flatMap(item => {
        const f = (item ?? {}) as Record<string, unknown>;
        return typeof f.konu === "string" && typeof f.neden === "string"
          ? [{ konu: f.konu, neden: f.neden }]
          : [];
      })
    : [];
  return {
    id: r.id,
    createdAt: String(r.created_at ?? ""),
    hidden: r.hidden_at != null,
    placeholder: r.model === "yer-tutucu",
    ozet: content.ozet,
    gucluYanlar: strings(content.gucluYanlar),
    calisilacaklar: focus,
    haftalikPlan: strings(content.haftalikPlan),
  };
}

export async function loadStudentInsight(
  studentId: string
): Promise<StudentInsight | null> {
  const { data, error } = await supabase
    .from("ai_student_insights")
    .select("id, created_at, hidden_at, model, content")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error("Yapay zekâ analizi okunamadı.", { cause: error });
  }
  return readStudentInsight(data);
}

/** Kurumda yapay zekâ açık mı? Kapı sunucuda; burada yalnız düğmeyi göstermek için. */
export async function loadAiInsightsEnabled(
  organizationId: string
): Promise<boolean> {
  const { data, error } = await supabase.rpc("organization_feature_enabled", {
    target_organization_id: organizationId,
    target_feature_key: "ai_insights",
  });
  if (error) {
    throw new Error("Yapay zekâ durumu okunamadı.", { cause: error });
  }
  return data === true;
}

export const AI_INSIGHT_ERROR_TEXT: Record<string, string> = {
  feature_off: "Yapay zekâ analizleri kurumunuzda açık değil.",
  not_found: "Bu öğrencinin verisini görme yetkiniz yok.",
  not_enough_data:
    "Analiz için henüz yeterli veri yok. Bir deneme sonucu ya da yoklama girildiğinde yeniden deneyin.",
  insight_hidden:
    "Öğretmen bu öğrencinin analizini gizledi; yeni analiz hazırlanamaz.",
  refresh_too_soon: "Analiz en çok günde bir kez yenilenebilir.",
  budget_exhausted:
    "Kurumun bu ayki yapay zekâ kotası doldu. Ay başında yeniden açılır.",
  rate_limited: "Kısa sürede çok fazla istek gönderildi. Biraz sonra deneyin.",
  ai_unavailable:
    "Yapay zekâ hizmetine şu an ulaşılamıyor. Birkaç dakika sonra deneyin.",
  ai_busy: "Yapay zekâ şu an yoğun. Biraz sonra yeniden deneyin.",
  ai_misconfigured:
    "Yapay zekâ ayarı bu ortamda geçerli değil. ORBIT destek ekibine haber verin.",
  insight_rejected:
    "Hazırlanan analiz kalite denetiminden geçmedi ve gösterilmedi. Yeniden deneyin.",
  insight_failed:
    "Analiz hazırlanırken bir sorun oluştu. Biraz sonra yeniden deneyin.",
  questions_failed:
    "Sorular hazırlanırken bir sorun oluştu. Biraz sonra yeniden deneyin.",
  service_unavailable:
    "Yapay zekâ hizmeti şu an kullanılamıyor. Birkaç dakika sonra deneyin.",
  invalid_input: "İstek geçersiz. Sayfayı yenileyip yeniden deneyin.",
  method_not_allowed:
    "İstek kabul edilmedi. Sayfayı yenileyip yeniden deneyin.",
  origin_not_allowed:
    "İstek kabul edilmedi. Sayfayı yenileyip yeniden deneyin.",
  password_change_required:
    "Bu işlemi yapmadan önce şifrenizi değiştirmeniz gerekiyor.",
  unauthorized: "Oturumunuz düşmüş görünüyor. Tekrar giriş yapın.",
  forbidden: "Oturumunuz düşmüş görünüyor. Tekrar giriş yapın.",
};

/**
 * YZ sunucu fonksiyonunu çağırır; hata kodunu verilen Türkçe metne çevirir.
 * Öğrenci (YZ1) ve kurum (YZ2) analizi aynı yolu kullanır.
 */
export async function invokeAiFunction(
  name: string,
  body: Record<string, unknown>,
  texts: Record<string, string>
): Promise<"created" | "cached" | "from_pool"> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let payload: { error?: string } | undefined;
    try {
      payload = (await (
        error as { context?: { json?: () => Promise<unknown> } }
      ).context?.json?.()) as typeof payload;
    } catch {
      payload = undefined;
    }
    const text =
      (payload?.error ? texts[payload.error] : undefined) ??
      "Analiz hazırlanamadı. Lütfen yeniden deneyin.";
    throw new Error(text, { cause: error });
  }
  const status = (data as { data?: { status?: unknown } } | null)?.data?.status;
  if (status === "cached" || status === "from_pool") return status;
  return "created";
}

export function requestStudentInsight(
  studentId: string,
  refresh = false
): Promise<"created" | "cached" | "from_pool"> {
  return invokeAiFunction(
    "ai-student-insight",
    { studentId, refresh },
    AI_INSIGHT_ERROR_TEXT
  );
}

export async function setStudentInsightHidden(
  insightId: string,
  hide: boolean
): Promise<void> {
  const { error } = await supabase.rpc("set_student_ai_insight_hidden", {
    target_insight_id: insightId,
    hide,
  });
  if (error) {
    throw new Error(
      error.code === "42501"
        ? "Bu analizi değiştirme yetkiniz yok."
        : "Analiz güncellenemedi. Lütfen yeniden deneyin.",
      { cause: error }
    );
  }
}
