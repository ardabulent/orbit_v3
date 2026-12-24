import { Anthropic } from "./deps.ts";
import {
  type AiRequest,
  type AiResult,
  AiUnavailableError,
  callGemini,
  type ProviderChoice,
  stripJsonFence,
} from "./aiProvider.ts";

/**
 * Seçilen sağlayıcıyı çağırır (2026-12-24). Seçim ve Gemini `aiProvider.ts`'te
 * (dış paketsiz, sınanır); Claude resmî kütüphaneyle burada. Çağıran, yer
 * tutucu ve "reddedildi" durumlarını kendisi karşılar.
 *
 * Gönderilen ve gelen metin loga YAZILMAZ; yalnız durum kodu yukarı taşınır.
 */

type Live = Extract<ProviderChoice, { kind: "claude" } | { kind: "gemini" }>;

async function callClaude(
  apiKey: string,
  request: AiRequest
): Promise<AiResult> {
  const client = new Anthropic({
    apiKey,
    maxRetries: 1,
    timeout: request.timeoutMs,
  });
  const content = [
    ...(request.photo
      ? [
          {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: request.photo.mediaType,
              data: request.photo.data,
            },
          },
        ]
      : []),
    { type: "text" as const, text: request.user },
  ];
  const response = await client.beta.messages.create({
    model: request.claudeModel,
    max_tokens: request.maxOutputTokens,
    ...(request.claudeFallback
      ? {
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default" as const,
        }
      : {}),
    system: request.system,
    messages: [{ role: "user", content }],
    output_config: {
      effort: request.effort,
      format: { type: "json_schema", schema: request.schema },
    },
  });
  // Yedek model devreye girdiyse cevabı o yazmıştır; fiyat ona göre.
  const model = response.model || request.claudeModel;
  const result: AiResult = {
    model,
    json: null,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    free: false,
  };
  if (response.stop_reason !== "end_turn") {
    // `refusal` ya da `max_tokens`: metin yok sayılır, maliyet yazılır.
    return result;
  }
  // Son `fallback` bloğundan sonraki metin geçerli cevaptır.
  let text = "";
  for (const block of response.content) {
    if (block.type === "fallback") text = "";
    else if (block.type === "text") text += block.text;
  }
  try {
    result.json = JSON.parse(stripJsonFence(text));
  } catch {
    result.json = null;
  }
  return result;
}

export async function callModel(
  choice: Live,
  request: AiRequest
): Promise<AiResult> {
  if (choice.kind === "gemini") return callGemini(choice, request);
  try {
    return await callClaude(choice.apiKey, request);
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      const status = typeof error.status === "number" ? error.status : null;
      throw new AiUnavailableError(status, status === 429 || status === 529);
    }
    throw new AiUnavailableError(null, false);
  }
}
