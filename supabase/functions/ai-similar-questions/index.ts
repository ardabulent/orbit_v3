import { createClient, type SupabaseClient, z } from "../_shared/deps.ts";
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
  type SimilarQuestion,
} from "../_shared/aiSimilarQuestions.ts";
import {
  isTopicKey,
  pickTopicKey,
  POOL_DAILY_LIMIT,
  POOL_MODEL,
  type PoolQuestion,
  readCandidates,
  readPoolPick,
  readVerifyResult,
  type TopicCandidate,
  topicColumns,
  VERIFY_JSON_SCHEMA,
  VERIFY_SYSTEM_PROMPT,
  verifyStatus,
  verifyUserMessage,
} from "../_shared/aiQuestionPool.ts";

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
 *   6. Anahtar yoksa yer tutucu; varsa Claude Sonnet 5.5 (reddederse sunucu
 *      tarafı yedek model, `fallbacks: "default"`) ya da Gemini, JSON.
 *      Sağlayıcı `aiProvider.ts` ile seçilir (2026-12-24): `AI_PROVIDER`
 *      claude ya da gemini (Gemini yalnız `ORBIT_ORTAM` yerel/demo/prova iken).
 *   7. Cevap `checkSimilarQuestions`'tan geçmezse kaydedilmez. Maliyet her
 *      gerçek çağrıda `ai_usage`'a yazılır.
 *
 * Kurum içi soru havuzu (2026-12-24):
 *   * Kaydın konusu biliniyorsa (`konu_anahtari`) ve havuzda bu öğrencinin
 *     görmediği, çapraz çözümden geçmiş her basamaktan bir soru varsa, sorular
 *     havuzdan gelir: yapay zekâ çağrılmaz, 5'lik üretim hakkı düşmez (ayrı
 *     günlük 20). Adım 3'ten önce bakılır.
 *   * Üretilen sorular cevabı gösterilmeden ayrıca çözdürülür (çapraz çözüm,
 *     `question_verify` harcaması). Konusu belli olanlar havuza girer; tutmayan
 *     "failed" girer ve dağıtılmaz. Yer tutucu havuza girmez.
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
  free: boolean;
};

async function generate(
  choice: Exclude<ProviderChoice, { kind: "blocked" }>,
  payload: SimilarPayload,
  photo: Photo | null,
  adaylar: TopicCandidate[]
): Promise<Generated> {
  if (choice.kind === "placeholder") {
    return {
      model: PLACEHOLDER_MODEL,
      questions: placeholderSimilarQuestions(payload),
      inputTokens: 0,
      outputTokens: 0,
      free: true,
    };
  }
  const result = await callModel(choice, {
    system: SIMILAR_SYSTEM_PROMPT,
    user: similarUserMessage(payload, adaylar),
    schema: SIMILAR_JSON_SCHEMA,
    photo,
    maxOutputTokens: 8000,
    effort: "medium",
    timeoutMs: 90_000,
    claudeModel: MODEL,
    claudeFallback: true,
  });
  return {
    model: result.model,
    questions: result.json,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    free: result.free,
  };
}

type Verified = {
  result: (boolean | null)[];
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  free: boolean;
};

/** Çapraz çözüm: soruları cevabı göstermeden çözdür, harfleri karşılaştır. */
async function crossSolve(
  choice: Extract<ProviderChoice, { kind: "claude" } | { kind: "gemini" }>,
  sorular: SimilarQuestion[]
): Promise<Verified> {
  const empty = sorular.map(() => null);
  try {
    const result = await callModel(choice, {
      system: VERIFY_SYSTEM_PROMPT,
      user: verifyUserMessage(sorular),
      schema: VERIFY_JSON_SCHEMA,
      photo: null,
      maxOutputTokens: 6000,
      effort: "medium",
      timeoutMs: 90_000,
      claudeModel: MODEL,
      claudeFallback: true,
    });
    return {
      result: readVerifyResult(result.json, sorular) ?? empty,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      free: result.free,
    };
  } catch (error) {
    // Çapraz çözüm yapılamadıysa sorular yine gösterilir; havuza "pending"
    // girer ve kimseye dağıtılmaz.
    const known = error instanceof AiUnavailableError ? error : null;
    console.error(`${TAG} cross-solve failed`, known?.status ?? "network");
    return {
      result: empty,
      model: null,
      inputTokens: 0,
      outputTokens: 0,
      free: true,
    };
  }
}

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

  // 2b. Havuz: konu belliyse ve görülmemiş üç soru varsa yapay zekâ çağrılmaz
  const topicKey = isTopicKey(s.konu_anahtari) ? s.konu_anahtari : null;
  if (
    topicKey &&
    typeof s.bugun_havuz === "number" &&
    s.bugun_havuz < POOL_DAILY_LIMIT
  ) {
    const { data: picked, error: pickError } = await adminClient.rpc(
      "internal_pick_pool_questions",
      {
        target_organization_id: organizationId,
        topic_key: topicKey,
        viewer_id: userData.user.id,
      }
    );
    if (pickError) {
      // Havuz okunamazsa üretime düşülür; hata kullanıcıya yansımaz.
      console.error(`${TAG} pool pick failed`, pickError.code);
    }
    const fromPool = pickError ? null : readPoolPick(picked);
    if (fromPool) {
      const saved = await saveQuestions(adminClient, {
        organizationId,
        studentId,
        entryId: input.entryId,
        viewerId: userData.user.id,
        sorular: fromPool,
        model: POOL_MODEL,
        usedPhoto: false,
        fromPool: true,
        topicKey,
      });
      return saved
        ? finish(200, { status: "from_pool" })
        : finish(500, { error: "questions_failed" });
    }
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
  const adaylar = topicKey ? [] : readCandidates(s.adaylar);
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
  const choice = chooseProvider(name => Deno.env.get(name));
  if (choice.kind === "blocked") {
    console.error(`${TAG} provider blocked`, choice.reason);
    return finish(503, { error: "ai_misconfigured" });
  }
  let generated: Generated;
  try {
    generated = await generate(choice, payload, photo, adaylar);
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
      feature: "similar_questions",
      model: generated.model.slice(0, 80),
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

  // 8. Çapraz çözüm ve havuz (yalnız gerçek model)
  const live = choice.kind === "placeholder" ? null : choice;
  const verified = live
    ? await crossSolve(live, check.questions.sorular)
    : null;
  if (verified?.model) {
    const { error: verifyUsageError } = await adminClient
      .from("ai_usage")
      .insert({
        organization_id: organizationId,
        feature: "question_verify",
        model: verified.model.slice(0, 80),
        input_tokens: verified.inputTokens,
        output_tokens: verified.outputTokens,
        cost_micro_usd: verified.free
          ? 0
          : costMicroUsd(
              verified.model,
              verified.inputTokens,
              verified.outputTokens
            ),
      });
    if (verifyUsageError) {
      console.error(`${TAG} verify usage write failed`, verifyUsageError.code);
      return finish(500, { error: "questions_failed" });
    }
  }
  const chosenTopic =
    topicKey ??
    pickTopicKey(
      ((generated.questions ?? {}) as Record<string, unknown>).konu,
      adaylar
    );

  let sorular: (SimilarQuestion & Partial<PoolQuestion>)[] =
    check.questions.sorular.map((row, index) => ({
      ...row,
      ...(verified ? { dogrulandi: verified.result[index] } : {}),
    }));

  if (live && chosenTopic && generated.model !== PLACEHOLDER_MODEL) {
    const columns = topicColumns(chosenTopic);
    const { data: poolRows, error: poolError } = await adminClient
      .from("question_pool_items")
      .insert(
        check.questions.sorular.map((row, index) => ({
          organization_id: organizationId,
          ...columns,
          step: row.basamak,
          content: row,
          model: generated.model.slice(0, 80),
          verify_status: verifyStatus(verified?.result[index] ?? null),
        }))
      )
      .select("id, step");
    if (poolError || !poolRows) {
      // Havuza yazılamazsa sorular yine öğrenciye gösterilir.
      console.error(`${TAG} pool write failed`, poolError?.code);
    } else {
      const byStep = new Map(
        (poolRows as { id: string; step: string }[]).map(row => [
          row.step,
          row.id,
        ])
      );
      sorular = sorular.map(row => {
        const id = byStep.get(row.basamak);
        return id ? { ...row, havuz_id: id } : row;
      });
    }
  }

  const saved = await saveQuestions(adminClient, {
    organizationId,
    studentId,
    entryId: input.entryId,
    viewerId: userData.user.id,
    sorular,
    model: generated.model,
    usedPhoto: photo !== null,
    fromPool: false,
    topicKey: chosenTopic,
  });
  if (!saved) return finish(500, { error: "questions_failed" });

  return finish(200, { status: "created" });
});

type SaveInput = {
  organizationId: string;
  studentId: string;
  entryId: string;
  viewerId: string;
  sorular: (SimilarQuestion & Partial<PoolQuestion>)[];
  model: string;
  usedPhoto: boolean;
  fromPool: boolean;
  topicKey: string | null;
};

/**
 * Soruları deftere bağlar; havuz sorularını "görüldü" işaretler ki aynı kişiye
 * bir daha gelmesin. Görüldü yazılamazsa kayıt yine yapılır (en kötü ihtimalle
 * aynı soru bir kez daha gelir).
 */
async function saveQuestions(
  adminClient: SupabaseClient,
  input: SaveInput
): Promise<boolean> {
  const seen = input.sorular.flatMap(row =>
    row.havuz_id ? [{ item_id: row.havuz_id, user_id: input.viewerId }] : []
  );
  if (seen.length > 0) {
    const { error: viewError } = await adminClient
      .from("question_pool_views")
      .upsert(seen, { onConflict: "item_id,user_id", ignoreDuplicates: true });
    if (viewError)
      console.error(`${TAG} pool view write failed`, viewError.code);
  }
  const { error: insertError } = await adminClient
    .from("ai_similar_questions")
    .insert({
      organization_id: input.organizationId,
      student_id: input.studentId,
      mistake_entry_id: input.entryId,
      content: { sorular: input.sorular },
      model: input.model.slice(0, 80),
      used_photo: input.usedPhoto,
      from_pool: input.fromPool,
      ...topicColumns(input.topicKey),
    });
  if (insertError) {
    console.error(`${TAG} questions write failed`, insertError.code);
    return false;
  }
  return true;
}
