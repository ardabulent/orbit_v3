import { createClient, z } from "../_shared/deps.ts";
import { AiUnavailableError, chooseProvider } from "../_shared/aiProvider.ts";
import { callModel } from "../_shared/aiModel.ts";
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
import { tokenRejection } from "../_shared/tokenCheck.ts";
import { costMicroUsd, PLACEHOLDER_MODEL } from "../_shared/aiInsight.ts";
import {
  checkExplanation,
  EXPLAIN_DAILY_LIMIT,
  EXPLAIN_JSON_SCHEMA,
  EXPLAIN_SYSTEM_PROMPT,
  type Explanation,
  explainUserMessage,
  placeholderExplanation,
  readExplainQuestion,
} from "../_shared/aiQuestionExplain.ts";

/**
 * "Anlamadım": havuz sorusunun çözümünü basit, adım adım anlatır (C3,
 * 2026-12-24).
 *
 * Kurum sahibinin kararları: açıklama soruya kaydedilir, sonra basan öğrenci
 * aynısını yapay zekâ çağrılmadan görür; öğretmen en çok "anlamadım" denen
 * soruları liste olarak görür; öğrenci günde en çok 10 YENİ açıklama üretir
 * (benzer soru hakkından ayrı, kayıtlı açıklamayı görmek sayılmaz).
 *
 * Sıra:
 *   1. Kimlik, şifre kilidi ve saatlik sınır (`beginFunctionCall`).
 *   2. Çağıranın KENDİ yetkisiyle `mark_question_confused`: yalnız soruyu
 *      çözen öğrenci (değilse 403/404). "Anlamadım" işareti burada yazılır;
 *      kayıtlı açıklama varsa o döner, model çağrılmaz.
 *   3. Günlük sınır, bütçe, üretim (Claude Sonnet 5.5 + sunucu tarafı yedek
 *      model ya da Gemini), çıktı denetimi.
 *   4. Açıklama soruya yazılır (aynı anda iki öğrenci basarsa ilki kalır).
 * Her gerçek çağrının maliyeti `ai_usage`'a yazılır; yazılamazsa açıklama
 * kaydedilmez. Gönderilen ve gelen metin loga YAZILMAZ.
 */

const requestSchema = z.object({ itemId: z.string().uuid() });

const TAG = "[ai-explain-question]";
const MODEL = "claude-sonnet-5-5";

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
    const rejection = tokenRejection(userError);
    return jsonResponse({ error: rejection.error }, rejection.status, origin);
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
    "ai-explain-question",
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

  // 2. Çağıranın kendi yetkisiyle: işaret + kayıtlı açıklama
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  const { data: marked, error: markError } = await userClient.rpc(
    "mark_question_confused",
    { target_item_id: input.itemId }
  );
  if (markError) {
    if (markError.code === "42501") return finish(403, { error: "not_owner" });
    if (markError.code === "P0002") return finish(404, { error: "not_found" });
    console.error(`${TAG} mark failed`, markError.code);
    return finish(500, { error: "explain_failed" });
  }
  const m = (marked ?? {}) as Record<string, unknown>;
  const organizationId = m.organization_id;
  if (typeof organizationId !== "string") {
    return finish(404, { error: "not_found" });
  }
  const choice = chooseProvider(name => Deno.env.get(name));
  if (choice.kind === "blocked") {
    console.error(`${TAG} provider blocked`, choice.reason);
    return finish(503, { error: "ai_misconfigured" });
  }
  // Kayıtlı açıklama gösterilir; yalnız yapay zekâ bağlı değilken yazılmış
  // yer tutucu, gerçek sağlayıcı varken yeniden üretilir.
  const replacePlaceholder =
    m.yer_tutucu === true && choice.kind !== "placeholder";
  if (m.aciklama && typeof m.aciklama === "object" && !replacePlaceholder) {
    return finish(200, { status: "cached" });
  }

  // 3. Günlük sınır, soru, bütçe, üretim
  if (typeof m.bugun !== "number" || m.bugun >= EXPLAIN_DAILY_LIMIT) {
    return finish(429, { error: "daily_limit", limit: EXPLAIN_DAILY_LIMIT });
  }

  const { data: item, error: itemError } = await userClient
    .from("question_pool_items")
    .select("content")
    .eq("id", input.itemId)
    .maybeSingle();
  if (itemError) {
    console.error(`${TAG} item read failed`, itemError.code);
    return finish(500, { error: "explain_failed" });
  }
  const question = readExplainQuestion(item?.content);
  if (!question) return finish(404, { error: "not_found" });

  let explanation: Explanation;
  let model: string;
  if (choice.kind === "placeholder") {
    explanation = placeholderExplanation(question);
    model = PLACEHOLDER_MODEL;
  } else {
    const { data: left, error: budgetError } = await adminClient.rpc(
      "internal_ai_budget_left",
      { target_organization_id: organizationId }
    );
    if (budgetError) {
      console.error(`${TAG} budget check failed`, budgetError.code);
      return finish(500, { error: "explain_failed" });
    }
    if (typeof left !== "number" || left <= 0) {
      return finish(429, { error: "budget_exhausted" });
    }

    let result: Awaited<ReturnType<typeof callModel>>;
    try {
      result = await callModel(choice, {
        system: EXPLAIN_SYSTEM_PROMPT,
        user: explainUserMessage(question),
        schema: EXPLAIN_JSON_SCHEMA as unknown as Record<string, unknown>,
        maxOutputTokens: 3000,
        effort: "low",
        timeoutMs: 60_000,
        claudeModel: MODEL,
        claudeFallback: true,
      });
    } catch (error) {
      const known = error instanceof AiUnavailableError ? error : null;
      console.error(`${TAG} model call failed`, known?.status ?? "network");
      return known?.busy
        ? finish(429, { error: "ai_busy" })
        : finish(502, { error: "ai_unavailable" });
    }
    model = result.model;

    const { error: usageError } = await adminClient.from("ai_usage").insert({
      organization_id: organizationId,
      feature: "question_explain",
      model: result.model.slice(0, 80),
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      cost_micro_usd: result.free
        ? 0
        : costMicroUsd(result.model, result.inputTokens, result.outputTokens),
    });
    if (usageError) {
      console.error(`${TAG} usage write failed`, usageError.code);
      return finish(500, { error: "explain_failed" });
    }

    const check = checkExplanation(result.json, question);
    if (!check.ok) {
      console.error(`${TAG} output rejected`, check.reason);
      return finish(502, { error: "explain_rejected" });
    }
    explanation = check.explanation;
  }

  // 4. Soruya yaz (aynı anda iki öğrenci basarsa ilki kalır; yer tutucunun
  //    üzerine yazılır)
  const { error: saveError } = await adminClient
    .from("question_pool_explanations")
    .upsert(
      {
        item_id: input.itemId,
        organization_id: organizationId,
        content: explanation,
        model: model.slice(0, 80),
        created_by: userData.user.id,
      },
      { onConflict: "item_id", ignoreDuplicates: !replacePlaceholder }
    );
  if (saveError) {
    console.error(`${TAG} explanation write failed`, saveError.code);
    return finish(500, { error: "explain_failed" });
  }

  return finish(200, { status: "created" });
});
