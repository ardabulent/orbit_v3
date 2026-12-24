/**
 * Yapay zekâ sağlayıcı katmanı (2026-12-24, kurum sahibi onayı).
 *
 * Üç `ai-*` fonksiyonu modeli doğrudan değil bu katman üzerinden çağırır:
 * aynı istek (talimat + veri + JSON şeması + isteğe bağlı fotoğraf) Claude'a
 * ya da Gemini'ye gider; hangisinin çalışacağını sunucu ayarı belirler.
 *
 *   AI_PROVIDER    claude (varsayılan) | gemini
 *   ORBIT_ORTAM    yerel | demo | canli ... — Gemini yalnız yerel ve demoda
 *   GEMINI_MODEL   isteğe bağlı; yoksa DEFAULT_GEMINI_MODEL
 *
 * **Canlı kilidi:** Gemini yalnız ücretsiz katmanla, yalnız SAHTE veriyle
 * kullanılır. Google'ın ücretsiz katman koşulları gönderilen içeriğin ürün
 * geliştirmede kullanılabileceğini ve insanlarca okunabileceğini söyler
 * (2026-03-23 tarihli koşullar). Bu yüzden `ORBIT_ORTAM` yerel ya da demo
 * değilse — ayar hiç yoksa da — Gemini REDDEDİLİR, kilitli tarafta kalınır.
 *
 * Bu dosya bilerek dış paket içermez (vitest'te sınanır). Claude çağrısı,
 * resmî kütüphaneyi kullandığı için `aiClaude.ts`'te durur.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ALLOWED_ENVS = ["yerel", "demo"] as const;
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models";

export type AiPhoto = {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string; // base64
};

export type AiRequest = {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  photo?: AiPhoto | null;
  maxOutputTokens: number;
  /** Düşünme derinliği: analizlerde "low", soru üretiminde "medium". */
  effort: "low" | "medium";
  timeoutMs: number;
  /** Claude tarafında kullanılacak model. */
  claudeModel: string;
  /** Claude reddederse sunucu tarafı yedek model (yalnız benzer soru). */
  claudeFallback?: boolean;
};

export type AiResult = {
  /** Cevabı gerçekten yazan model (yedek devreye girdiyse o). */
  model: string;
  /** Ayrıştırılmış JSON; reddedildi, yarım kaldı ya da bozuksa null. */
  json: unknown;
  inputTokens: number;
  outputTokens: number;
  /** Ücretsiz katman: maliyet 0 yazılır, sayım yine yapılır. */
  free: boolean;
};

export type ProviderChoice =
  | { kind: "placeholder" }
  | { kind: "claude"; apiKey: string }
  | { kind: "gemini"; apiKey: string; model: string }
  | { kind: "blocked"; reason: "gemini_not_allowed" | "unknown_provider" };

/** Sağlayıcıya ulaşılamadı. `busy`: kota/yoğunluk (429), kullanıcıya "yoğun". */
export class AiUnavailableError extends Error {
  constructor(
    readonly status: number | null,
    readonly busy: boolean
  ) {
    super(busy ? "ai_busy" : "ai_unavailable");
    this.name = "AiUnavailableError";
  }
}

type Env = (name: string) => string | undefined;

function clean(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Hangi sağlayıcının çalışacağını ayarlardan seçer. Anahtar yoksa yer tutucu
 * (dışarıya hiçbir şey gitmez); bilinmeyen sağlayıcı ya da canlıda Gemini
 * reddedilir.
 */
export function chooseProvider(env: Env): ProviderChoice {
  const provider = clean(env("AI_PROVIDER")) || "claude";
  if (provider === "claude") {
    const apiKey = env("ANTHROPIC_API_KEY")?.trim();
    return apiKey ? { kind: "claude", apiKey } : { kind: "placeholder" };
  }
  if (provider === "gemini") {
    const ortam = clean(env("ORBIT_ORTAM"));
    if (!(GEMINI_ALLOWED_ENVS as readonly string[]).includes(ortam)) {
      return { kind: "blocked", reason: "gemini_not_allowed" };
    }
    const apiKey = env("GEMINI_API_KEY")?.trim();
    if (!apiKey) return { kind: "placeholder" };
    const model = env("GEMINI_MODEL")?.trim() || DEFAULT_GEMINI_MODEL;
    return { kind: "gemini", apiKey, model };
  }
  return { kind: "blocked", reason: "unknown_provider" };
}

// ---------------------------------------------------------------------------
// Gemini (REST, düz fetch)
// ---------------------------------------------------------------------------

/** Gemini isteğinin gövdesi (generateContent). */
export function geminiRequestBody(request: AiRequest): Record<string, unknown> {
  const parts: Record<string, unknown>[] = [];
  if (request.photo) {
    parts.push({
      inlineData: {
        mimeType: request.photo.mediaType,
        data: request.photo.data,
      },
    });
  }
  parts.push({ text: request.user });
  return {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseMimeType: "application/json",
      responseJsonSchema: request.schema,
      maxOutputTokens: request.maxOutputTokens,
      thinkingConfig: {
        thinkingLevel: request.effort === "low" ? "MINIMAL" : "LOW",
      },
    },
  };
}

/** Model JSON'u ``` içine sararsa sarmalı atar. */
export function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1] : trimmed;
}

function parseJson(text: string): unknown {
  if (!text.trim()) return null;
  try {
    return JSON.parse(stripJsonFence(text));
  } catch {
    return null;
  }
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : 0;
}

/**
 * Gemini cevabını ortak sonuca çevirir. Engellenen istem, `STOP` dışında biten
 * ya da bozuk JSON → `json: null` (çağıran kaydetmez). Düşünme tokenları da
 * çıktı sayılır.
 */
export function parseGeminiResponse(model: string, body: unknown): AiResult {
  const value = (body ?? {}) as Record<string, unknown>;
  const usage = (value.usageMetadata ?? {}) as Record<string, unknown>;
  const result: AiResult = {
    model,
    json: null,
    inputTokens: count(usage.promptTokenCount),
    outputTokens:
      count(usage.candidatesTokenCount) + count(usage.thoughtsTokenCount),
    free: true,
  };
  const feedback = (value.promptFeedback ?? {}) as Record<string, unknown>;
  if (feedback.blockReason) return result;
  const candidates = Array.isArray(value.candidates) ? value.candidates : [];
  const first = (candidates[0] ?? {}) as Record<string, unknown>;
  if (first.finishReason !== "STOP") return result;
  const content = (first.content ?? {}) as Record<string, unknown>;
  const parts = Array.isArray(content.parts) ? content.parts : [];
  let text = "";
  for (const part of parts) {
    const p = (part ?? {}) as Record<string, unknown>;
    if (p.thought === true) continue;
    if (typeof p.text === "string") text += p.text;
  }
  result.json = parseJson(text);
  return result;
}

/** Gemini'yi çağırır. Anahtar URL'ye değil başlığa yazılır (loglara düşmesin). */
export async function callGemini(
  choice: { apiKey: string; model: string },
  request: AiRequest,
  fetchImpl: typeof fetch = fetch
): Promise<AiResult> {
  let response: Response;
  try {
    response = await fetchImpl(
      `${GEMINI_ENDPOINT}/${encodeURIComponent(choice.model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": choice.apiKey,
        },
        body: JSON.stringify(geminiRequestBody(request)),
        signal: AbortSignal.timeout(request.timeoutMs),
      }
    );
  } catch {
    throw new AiUnavailableError(null, false);
  }
  if (!response.ok) {
    // Gövde okunmaz: hata metni istemi yansıtabilir, loga gitmesin.
    await response.body?.cancel();
    throw new AiUnavailableError(response.status, response.status === 429);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AiUnavailableError(response.status, false);
  }
  return parseGeminiResponse(choice.model, body);
}
