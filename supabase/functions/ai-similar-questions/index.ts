import { Anthropic, createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import {
  beginFunctionCall,
  finishFunctionCall,
} from "../_shared/requestGuard.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";
import { costMicroUsd, PLACEHOLDER_MODEL } from "../_shared/aiInsight.ts";
import {
  buildSimilarPayload,
  checkSimilarQuestions,
  DAILY_LIMIT,
  placeholderSimilarQuestions,
  SIMILAR_JSON_SCHEMA,
  SIMILAR_SYSTEM_PROMPT,
  similarPayloadHasData,
  similarUserMessage,
  type SimilarPayload,
} from "../_shared/aiSimilarQuestions.ts";

/**
 * Yanlış defterindeki soruya benzer soru (6.6 / YZ3, 2026-12-13).
 *
 * Kurum sahibinin kararları (2026-12-12): soruları yapay zekâ yazar, en çok
 * 3; soru fotoğrafı yalnız kullanıcı uyarıyı görüp onaylarsa gider
 * (`includePhoto`); öğrenci günde en çok 5 kez üretir.
 *
 * Sıra:
 *   1. Kimlik, şifre kilidi ve saatlik sınır (`beginFunctionCall`).
 *   2. Çağıranın KENDİ yetkisiyle `ai_similar_question_source`: yalnız
 *      kaydın sahibi öğrenci (değilse 42501 → 403). Özellik açık mı.
 *   3. Günlük sınır (İstanbul günü, öğrenci başına 5 üretim).
 *   4. Fotoğraf yalnız `includePhoto` ise, gizli depodan sunucu okur.
 *   5. Kurumun bu ayki bütçesi bitmişse Claude çağrılmaz.
 *   6. `ANTHROPIC_API_KEY` yoksa yer tutucu; varsa Claude Sonnet 5.5, JSON;
 *      reddederse sunucu tarafı yedek model (`fallbacks: "default"`).
 *   7. Cevap `checkSimilarQuestions`'tan geçmezse kaydedilmez. Maliyet her
 *      gerçek çağrıda `ai_usage`'a yazılır.
 * Gönderilen ve gelen metin, fotoğraf loga YAZILMAZ; yalnız kod ve sebep.
 */

const requestSchema = z.object({
  entryId: z.string().uuid(),
  includePhoto: z.boolean().optional().default(false),
});

const TAG = "[ai-similar-questions]";
const MODEL = "claude-sonnet-5-5";
const PHOTO_BUCKET = "mistake-photos";
/** Defter fotoğrafı tarayıcıda ~300 KB'a sıkıştırılır; bunun çok üstü reddedilir. */
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

type Photo = {
  data: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
};

type Generated = {
  model: string;
  questions: unknown;
  inputTokens: number;
  outputTokens: number;
};

function base64(bytes: Uint8Array): string {
  let text = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    text += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(text);
}

function photoType(type: string): Photo["mediaType"] {
  if (type === "image/png" || type === "image/webp") return type;
  return "image/jpeg";
}

async function generate(
  apiKey: string | undefined,
  payload: SimilarPayload,
  photo: Photo | null
): Promise<Generated> {
  if (!apiKey) {
    return {
      model: PLACEHOLDER_MODEL,
      questions: placeholderSimilarQuestions(payload),
      inputTokens: 0,
      outputTokens: 0,
    };
  }
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 90_000 });
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SIMILAR_SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          ...(photo
            ? [
                {
                  type: "image" as const,
                  source: {
                    type: "base64" as const,
                    media_type: photo.mediaType,
                    data: photo.data,
                  },
                },
              ]
            : []),
          { type: "text" as const, text: similarUserMessage(payload) },
        ],
      },
    ],
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: SIMILAR_JSON_SCHEMA },
    },
  });
  // Yedek model devreye girdiyse cevabı o yazmıştır; fiyat ona göre.
  const served = response.model || MODEL;
  const usage = {
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
  if (response.stop_reason !== "end_turn") {
    // `refusal` ya da `max_tokens`: metin yok sayılır, maliyet yazılır.
    return { model: served, questions: null, ...usage };
  }
  // Son `fallback` bloğundan sonraki metin geçerli cevaptır.
  let text = "";
  for (const block of response.content) {
    if (block.type === "fallback") text = "";
    else if (block.type === "text") text += block.text;
  }
  let questions: unknown = null;
  try {
    questions = JSON.parse(text);
  } catch {
    questions = null;
  }
  return { model: served, questions, ...usage };
}

Deno.serve(async request => {
  const origin = request.headers.get("origin");

  if (!isAllowedOrigin(origin)) {
    return jsonResponse({ error: "origin_not_allowed" }, 403, null);
  }
  if (request.method === "OPTIONS") {
    return preflightResponse(origin);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = pickApiKey(
    Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"),
    Deno.env.get("SUPABASE_ANON_KEY")
  );
  const serviceRoleKey = pickApiKey(
    Deno.env.get("SUPABASE_SECRET_KEYS"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  );
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "unauthorized" }, 401, origin);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(
    authorization.slice("Bearer ".length)
  );
  if (userError || !userData.user) {
    return jsonResponse({ error: "forbidden" }, 403, origin);
  }

  let input: z.infer<typeof requestSchema>;
  try {
    input = requestSchema.parse(await request.json());
  } catch {
    return jsonResponse({ error: "invalid_input" }, 400, origin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const guard = await beginFunctionCall(
    adminClient,
    "ai-similar-questions",
    userData.user.id,
    null,
    TAG,
    authorization
  );
  if (guard.kind === "password_locked") {
    return jsonResponse({ error: "password_change_required" }, 403, origin);
  }
  if (guard.kind === "rate_limited") {
    return jsonResponse(
      { error: "rate_limited", limit: guard.limit },
      429,
      origin
    );
  }
  if (guard.kind !== "proceed") {
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }
  const finish = async (
    status: number,
    body: Record<string, unknown>
  ): Promise<Response> => {
    await finishFunctionCall(adminClient, guard.callId, body, TAG);
    return jsonResponse(status === 200 ? { data: body } : body, status, origin);
  };

  // 2. Çağıranın kendi yetkisiyle
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  const { data: source, error: sourceError } = await userClient.rpc(
    "ai_similar_question_source",
    { target_entry_id: input.entryId }
  );
  if (sourceError) {
    if (sourceError.code === "42501") {
      return finish(403, { error: "not_owner" });
    }
    console.error(`${TAG} source failed`, sourceError.code);
    return finish(500, { error: "questions_failed" });
  }
  const s = (source ?? {}) as Record<string, unknown>;
  const organizationId = s.organization_id;
  const studentId = s.student_id;
  if (typeof organizationId !== "string" || typeof studentId !== "string") {
    return finish(404, { error: "not_found" });
  }

  const { data: enabled, error: featureError } = await userClient.rpc(
    "organization_feature_enabled",
    {
      target_organization_id: organizationId,
      target_feature_key: "ai_insights",
    }
  );
  if (featureError) {
    console.error(`${TAG} feature check failed`, featureError.code);
    return finish(500, { error: "questions_failed" });
  }
  if (enabled !== true) {
    return finish(403, { error: "feature_off" });
  }

  // 3. Günlük sınır
  if (typeof s.bugun !== "number" || s.bugun >= DAILY_LIMIT) {
    return finish(429, { error: "daily_limit", limit: DAILY_LIMIT });
  }

  // 4. Fotoğraf yalnız onaylandıysa
  let photo: Photo | null = null;
  const photoPath = typeof s.photo_path === "string" ? s.photo_path : null;
  if (input.includePhoto && photoPath) {
    const { data: blob, error: photoError } = await adminClient.storage
      .from(PHOTO_BUCKET)
      .download(photoPath);
    if (photoError || !blob) {
      console.error(`${TAG} photo read failed`);
      return finish(500, { error: "questions_failed" });
    }
    if (blob.size > MAX_PHOTO_BYTES) {
      return finish(413, { error: "photo_too_large" });
    }
    photo = {
      data: base64(new Uint8Array(await blob.arrayBuffer())),
      mediaType: photoType(blob.type),
    };
  }

  const payload = buildSimilarPayload(source);
  if (!similarPayloadHasData(payload, photo !== null)) {
    return finish(422, { error: "not_enough_data" });
  }

  // 5. Bütçe
  const { data: left, error: budgetError } = await adminClient.rpc(
    "internal_ai_budget_left",
    { target_organization_id: organizationId }
  );
  if (budgetError) {
    console.error(`${TAG} budget check failed`, budgetError.code);
    return finish(500, { error: "questions_failed" });
  }
  if (typeof left !== "number" || left <= 0) {
    return finish(429, { error: "budget_exhausted" });
  }

  // 6. Üretim
  let generated: Generated;
  try {
    generated = await generate(
      Deno.env.get("ANTHROPIC_API_KEY"),
      payload,
      photo
    );
  } catch (error) {
    const status = error instanceof Anthropic.APIError ? error.status : null;
    console.error(`${TAG} model call failed`, status ?? "network");
    return finish(502, { error: "ai_unavailable" });
  }

  if (generated.model !== PLACEHOLDER_MODEL) {
    const { error: usageError } = await adminClient.from("ai_usage").insert({
      organization_id: organizationId,
      feature: "similar_questions",
      model: generated.model.slice(0, 80),
      input_tokens: generated.inputTokens,
      output_tokens: generated.outputTokens,
      cost_micro_usd: costMicroUsd(
        generated.model,
        generated.inputTokens,
        generated.outputTokens
      ),
    });
    if (usageError) {
      // Harcama yazılamadıysa sorular da kaydedilmez: tavan sayılamayan
      // çağrıyla aşılmasın.
      console.error(`${TAG} usage write failed`, usageError.code);
      return finish(500, { error: "questions_failed" });
    }
  }

  // 7. Denetim ve kayıt
  const check = checkSimilarQuestions(generated.questions);
  if (!check.ok) {
    console.error(`${TAG} output rejected`, check.reason);
    return finish(502, { error: "questions_rejected" });
  }

  const { error: insertError } = await adminClient
    .from("ai_similar_questions")
    .insert({
      organization_id: organizationId,
      student_id: studentId,
      mistake_entry_id: input.entryId,
      content: check.questions,
      model: generated.model.slice(0, 80),
      used_photo: photo !== null,
    });
  if (insertError) {
    console.error(`${TAG} questions write failed`, insertError.code);
    return finish(500, { error: "questions_failed" });
  }

  return finish(200, { status: "created" });
});
