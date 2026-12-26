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
  checkReview,
  cleanProgramText,
  placeholderReview,
  readReviewTopics,
  REVIEW_EXAMS,
  REVIEW_JSON_SCHEMA,
  REVIEW_LIMITS,
  REVIEW_SYSTEM_PROMPT,
  type ReviewSuggestion,
  reviewUserMessage,
} from "../_shared/aiCurriculumReview.ts";

/**
 * Yeni öğretim yılı müfredat önerileri (PR D, 2026-12-24).
 *
 * Kurum sahibinin kararları: yönetici yeni yılın programını ders ders yükler
 * (PDF tarayıcıda metne çevrilir, buraya yalnız metin gelir); yapay zekâ
 * kurumun bugünkü konu listesiyle karşılaştırıp öneri çıkarır; yönetici
 * onaylamadan hiçbir şey değişmez.
 *
 * Sıra:
 *   1. Kimlik, şifre kilidi ve saatlik sınır (`beginFunctionCall`).
 *   2. Çağıranın KENDİ yetkisiyle `curriculum_review_topics`: yalnız yönetici,
 *      özellik açıkken (değilse 403/403). Dersin bugünkü konuları döner.
 *   3. Bütçe, üretim (Claude Sonnet 5.5 + sunucu tarafı yedek model ya da
 *      Gemini), çıktı denetimi. Program metninden e-posta, cep telefonu ve
 *      TC kimlik numarası modele gitmeden silinir.
 *   4. Dersin bekleyen önerileri "eskidi" olur, yenileri yazılır.
 * Her gerçek çağrının maliyeti `ai_usage`'a yazılır; yazılamazsa öneri
 * kaydedilmez. Gönderilen ve gelen metin loga YAZILMAZ.
 */

const requestSchema = z.object({
  organizationId: z.string().uuid(),
  exam: z.enum(REVIEW_EXAMS),
  subject: z.string().trim().min(1).max(60),
  text: z
    .string()
    .min(REVIEW_LIMITS.minTextChars)
    .max(REVIEW_LIMITS.maxTextChars),
});

const TAG = "[ai-curriculum-review]";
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
    "ai-curriculum-review",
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

  // 2. Çağıranın kendi yetkisiyle: dersin bugünkü konuları
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: rawTopics, error: topicsError } = await userClient.rpc(
    "curriculum_review_topics",
    {
      target_organization_id: input.organizationId,
      target_exam: input.exam,
      target_subject: input.subject,
    }
  );
  if (topicsError) {
    if (topicsError.code === "42501") {
      return finish(403, { error: "not_admin" });
    }
    if (topicsError.code === "P0002") {
      return finish(403, { error: "feature_off" });
    }
    console.error(`${TAG} topics read failed`, topicsError.code);
    return finish(500, { error: "review_failed" });
  }
  const topics = readReviewTopics(rawTopics);
  if (topics.length === 0) {
    return finish(404, { error: "no_topics" });
  }

  const programText = cleanProgramText(input.text);
  if (programText.length < REVIEW_LIMITS.minTextChars) {
    return finish(400, { error: "text_too_short" });
  }

  const choice = chooseProvider(name => Deno.env.get(name));
  if (choice.kind === "blocked") {
    console.error(`${TAG} provider blocked`, choice.reason);
    return finish(503, { error: "ai_misconfigured" });
  }

  // 3. Bütçe, üretim, denetim
  let suggestions: ReviewSuggestion[];
  let model: string;
  if (choice.kind === "placeholder") {
    suggestions = placeholderReview(topics, programText);
    model = PLACEHOLDER_MODEL;
  } else {
    const { data: left, error: budgetError } = await adminClient.rpc(
      "internal_ai_budget_left",
      { target_organization_id: input.organizationId }
    );
    if (budgetError) {
      console.error(`${TAG} budget check failed`, budgetError.code);
      return finish(500, { error: "review_failed" });
    }
    if (typeof left !== "number" || left <= 0) {
      return finish(429, { error: "budget_exhausted" });
    }

    let result: Awaited<ReturnType<typeof callModel>>;
    try {
      result = await callModel(choice, {
        system: REVIEW_SYSTEM_PROMPT,
        user: reviewUserMessage({
          exam: input.exam,
          subject: input.subject,
          topics,
          programText,
        }),
        schema: REVIEW_JSON_SCHEMA as unknown as Record<string, unknown>,
        maxOutputTokens: 6000,
        effort: "medium",
        timeoutMs: 120_000,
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
      organization_id: input.organizationId,
      feature: "curriculum_review",
      model: result.model.slice(0, 80),
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      cost_micro_usd: result.free
        ? 0
        : costMicroUsd(result.model, result.inputTokens, result.outputTokens),
    });
    if (usageError) {
      console.error(`${TAG} usage write failed`, usageError.code);
      return finish(500, { error: "review_failed" });
    }

    const check = checkReview(result.json, topics);
    if (!check.ok) {
      console.error(`${TAG} output rejected`, check.reason);
      return finish(502, { error: "review_rejected" });
    }
    if (check.dropped > 0) {
      console.error(`${TAG} suggestions dropped`, check.dropped);
    }
    suggestions = check.suggestions;
  }

  // 4. Dersin bekleyen önerileri yenilenir
  const { data: written, error: saveError } = await adminClient.rpc(
    "internal_replace_curriculum_suggestions",
    {
      target_organization_id: input.organizationId,
      target_exam: input.exam,
      target_subject: input.subject,
      items: suggestions,
      model_name: model.slice(0, 80),
    }
  );
  if (saveError) {
    console.error(`${TAG} suggestions write failed`, saveError.code);
    return finish(500, { error: "review_failed" });
  }

  return finish(200, {
    status: "created",
    count: typeof written === "number" ? written : 0,
  });
});
