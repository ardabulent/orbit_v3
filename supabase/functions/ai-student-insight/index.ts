import { createClient, z } from "../_shared/deps.ts";
import {
  AiUnavailableError,
  chooseProvider,
  type ProviderChoice,
} from "../_shared/aiProvider.ts";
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
import {
  buildInsightPayload,
  checkInsight,
  costMicroUsd,
  INSIGHT_JSON_SCHEMA,
  INSIGHT_SYSTEM_PROMPT,
  insightUserMessage,
  payloadHasData,
  PLACEHOLDER_MODEL,
  placeholderInsight,
  type StudentInsight,
} from "../_shared/aiInsight.ts";

/**
 * Öğrenci profil analizi (6.6 / YZ1, 2026-12-12).
 *
 * Kurum sahibinin kararları: sağlayıcı Anthropic Claude; dışarıya ad, numara,
 * telefon, e-posta gitmez; ayrılma öncesi kurum başına aylık 10 $; analizi
 * öğrenci ve veli de görür, öğretmen gizleyebilir.
 *
 * Sıra:
 *   1. Kimlik, şifre kilidi ve saatlik sınır (`beginFunctionCall`).
 *   2. Çağıranın KENDİ yetkisiyle: öğrencinin kurumu, özellik açık mı,
 *      `student_progress_facts` ve `student_topic_success`. Göremediği
 *      öğrencinin verisini toplayamaz.
 *   3. Önbellek: son analiz 7 günden yeniyse yenisi yazılmaz; "yenile" ancak
 *      24 saat sonra. Öğretmenin gizlediği analiz varken yenisi yazılmaz
 *      (öğrenci yenileyerek gizlemeyi aşamasın).
 *   4. Kurumun bu ayki bütçesi bitmişse Claude çağrılmaz.
 *   5. Anahtar yoksa yer tutucu analiz (kurum sahibi: "API yerine
 *      placeholder koy"); varsa Claude Haiku 5.5 ya da Gemini, JSON biçiminde.
 *      Sağlayıcı `aiProvider.ts` ile seçilir (2026-12-24): `AI_PROVIDER`
 *      claude ya da gemini (Gemini yalnız `ORBIT_ORTAM` yerel/demo/prova iken).
 *   6. Cevap `checkInsight`'tan geçmezse kaydedilmez. Maliyet her durumda
 *      `ai_usage`'a yazılır.
 * Gönderilen ve gelen metin loga YAZILMAZ; yalnız kod ve sebep.
 */

const requestSchema = z.object({
  studentId: z.string().uuid(),
  refresh: z.boolean().optional().default(false),
});

const TAG = "[ai-student-insight]";
const MODEL = "claude-haiku-5-5";
const CACHE_DAYS = 7;
const REFRESH_HOURS = 24;
const HOUR = 60 * 60 * 1000;

type Generated = {
  model: string;
  insight: unknown;
  inputTokens: number;
  outputTokens: number;
  free: boolean;
};

async function generate(
  choice: Exclude<ProviderChoice, { kind: "blocked" }>,
  payload: ReturnType<typeof buildInsightPayload>
): Promise<Generated> {
  if (choice.kind === "placeholder") {
    return {
      model: PLACEHOLDER_MODEL,
      insight: placeholderInsight(payload),
      inputTokens: 0,
      outputTokens: 0,
      free: true,
    };
  }
  const result = await callModel(choice, {
    system: INSIGHT_SYSTEM_PROMPT,
    user: insightUserMessage(payload),
    schema: INSIGHT_JSON_SCHEMA,
    maxOutputTokens: 4000,
    effort: "low",
    timeoutMs: 45_000,
    claudeModel: MODEL,
  });
  return {
    model: result.model,
    insight: result.json,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    free: result.free,
  };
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
    "ai-student-insight",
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

  const { data: student, error: studentError } = await userClient
    .from("students")
    .select("organization_id")
    .eq("id", input.studentId)
    .maybeSingle();
  if (studentError) {
    console.error(`${TAG} student read failed`, studentError.code);
    return finish(500, { error: "insight_failed" });
  }
  if (!student) {
    return finish(404, { error: "not_found" });
  }
  const organizationId = student.organization_id as string;

  const { data: enabled, error: featureError } = await userClient.rpc(
    "organization_feature_enabled",
    {
      target_organization_id: organizationId,
      target_feature_key: "ai_insights",
    }
  );
  if (featureError) {
    console.error(`${TAG} feature check failed`, featureError.code);
    return finish(500, { error: "insight_failed" });
  }
  if (enabled !== true) {
    return finish(403, { error: "feature_off" });
  }

  const { data: facts, error: factsError } = await userClient.rpc(
    "student_progress_facts",
    { target_student_id: input.studentId }
  );
  if (factsError) {
    console.error(`${TAG} facts failed`, factsError.code);
    return finish(500, { error: "insight_failed" });
  }
  if (!facts) {
    return finish(404, { error: "not_found" });
  }

  // 3. Önbellek ve gizleme
  const { data: latest, error: latestError } = await adminClient
    .from("ai_student_insights")
    .select("created_at, hidden_at")
    .eq("student_id", input.studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latestError) {
    console.error(`${TAG} latest read failed`, latestError.code);
    return finish(500, { error: "insight_failed" });
  }
  if (latest) {
    const age = Date.now() - new Date(latest.created_at as string).getTime();
    if (latest.hidden_at) {
      return finish(409, { error: "insight_hidden" });
    }
    if (!input.refresh && age < CACHE_DAYS * 24 * HOUR) {
      return finish(200, { status: "cached" });
    }
    if (input.refresh && age < REFRESH_HOURS * HOUR) {
      return finish(429, { error: "refresh_too_soon" });
    }
  }

  const { data: topics, error: topicsError } = await userClient.rpc(
    "student_topic_success",
    { target_student_id: input.studentId }
  );
  if (topicsError) {
    console.error(`${TAG} topics failed`, topicsError.code);
    return finish(500, { error: "insight_failed" });
  }

  const payload = buildInsightPayload(facts, topics);
  if (!payloadHasData(payload)) {
    return finish(422, { error: "not_enough_data" });
  }

  // 4. Bütçe
  const { data: left, error: budgetError } = await adminClient.rpc(
    "internal_ai_budget_left",
    { target_organization_id: organizationId }
  );
  if (budgetError) {
    console.error(`${TAG} budget check failed`, budgetError.code);
    return finish(500, { error: "insight_failed" });
  }
  if (typeof left !== "number" || left <= 0) {
    return finish(429, { error: "budget_exhausted" });
  }

  // 5. Üretim
  const choice = chooseProvider(name => Deno.env.get(name));
  if (choice.kind === "blocked") {
    console.error(`${TAG} provider blocked`, choice.reason);
    return finish(503, { error: "ai_misconfigured" });
  }
  let generated: Generated;
  try {
    generated = await generate(choice, payload);
  } catch (error) {
    const known = error instanceof AiUnavailableError ? error : null;
    console.error(`${TAG} model call failed`, known?.status ?? "network");
    return known?.busy
      ? finish(429, { error: "ai_busy" })
      : finish(502, { error: "ai_unavailable" });
  }

  if (generated.model !== PLACEHOLDER_MODEL) {
    const { error: usageError } = await adminClient.from("ai_usage").insert({
      organization_id: organizationId,
      feature: "student_insight",
      model: generated.model,
      input_tokens: generated.inputTokens,
      output_tokens: generated.outputTokens,
      cost_micro_usd: generated.free
        ? 0
        : costMicroUsd(
            generated.model,
            generated.inputTokens,
            generated.outputTokens
          ),
    });
    if (usageError) {
      // Harcama yazılamadıysa analiz de kaydedilmez: tavan sayılamayan
      // çağrıyla aşılmasın.
      console.error(`${TAG} usage write failed`, usageError.code);
      return finish(500, { error: "insight_failed" });
    }
  }

  // 6. Denetim ve kayıt
  const check = checkInsight(generated.insight, payload);
  if (!check.ok) {
    console.error(`${TAG} output rejected`, check.reason);
    return finish(502, { error: "insight_rejected" });
  }
  const content: StudentInsight = check.insight;

  const { error: insertError } = await adminClient
    .from("ai_student_insights")
    .insert({
      organization_id: organizationId,
      student_id: input.studentId,
      content,
      model: generated.model,
    });
  if (insertError) {
    console.error(`${TAG} insight write failed`, insertError.code);
    return finish(500, { error: "insight_failed" });
  }

  return finish(200, { status: "created" });
});
