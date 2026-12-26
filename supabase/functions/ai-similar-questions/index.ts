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
import { tokenRejection } from "../_shared/tokenCheck.ts";
import { costMicroUsd, PLACEHOLDER_MODEL } from "../_shared/aiInsight.ts";
import {
  buildSimilarPayload,
  checkSimilarQuestions,
  DAILY_LIMIT,
  placeholderSimilarQuestions,
  SIMILAR_JSON_SCHEMA,
  SIMILAR_SYSTEM_PROMPT,
  similarPayloadHasData,
  previousQuestions,
  similarUserMessage,
  type SimilarQuestion,
} from "../_shared/aiSimilarQuestions.ts";
import {
  candidateTopicName,
  isTopicKey,
  pickTopicKey,
  POOL_DAILY_LIMIT,
  POOL_MODEL,
  type PoolQuestion,
  readCandidates,
  readPoolPick,
  topicColumns,
  TOPIC_JSON_SCHEMA,
  TOPIC_SYSTEM_PROMPT,
  topicUserMessage,
} from "../_shared/aiQuestionPool.ts";
import {
  type Ask,
  type AskFeature,
  draftsFrom,
  verifyAndRepair,
} from "../_shared/aiQuestionRepair.ts";

/**
 * Yanlış defterindeki soruya benzer soru (6.6 / YZ3, 2026-12-13; havuz ve
 * düzeltme 2026-12-24).
 *
 * Kurum sahibinin kararları: soruları yapay zekâ yazar, en çok 3; soru
 * fotoğrafı yalnız kullanıcı uyarıyı görüp onaylarsa gider (`includePhoto`);
 * öğrenci günde en çok 5 kez üretir. Kurum içi havuz önce gelir; öğrenciye
 * yalnız doğrulanmış soru gösterilir, uyarıyla soru gösterilmez.
 *
 * Sıra:
 *   1. Kimlik, şifre kilidi ve saatlik sınır (`beginFunctionCall`).
 *   2. Çağıranın KENDİ yetkisiyle `ai_similar_question_source`: yalnız
 *      kaydın sahibi öğrenci (değilse 42501 → 403). Özellik açık mı.
 *   3. Konu: kaynak verdiyse (önceki seçim, yazılmış konu ya da optik
 *      eşlemesi) o; yoksa kısa bir çağrıyla yapay zekâ soruya (onaylıysa
 *      fotoğrafa) bakıp kurumun konu listesinden seçer (`question_topic`).
 *      Bulunan konu, kayıtta konu boşsa deftere yazılır.
 *   4. Havuz: konu belliyse ve öğrencinin görmediği, doğrulanmış her
 *      basamaktan bir soru varsa sorular havuzdan gelir; üretim yapılmaz,
 *      5'lik hak düşmez (ayrı günlük 20).
 *   5. Günlük sınır, bütçe, üretim (Claude Sonnet 5.5 + sunucu tarafı yedek
 *      model ya da Gemini; `aiProvider.ts`).
 *   6. Basamak basamak kalite denetimi; geçen sorular kör çözülür, tutmayan
 *      düzeltilir, düzelmeyen ya da denetime takılan basamak baştan üretilir
 *      (`aiQuestionRepair.ts`). Hiç soru kalmazsa kayıt yapılmaz, hak düşmez.
 *   7. Konusu belli doğrulanmış sorular havuza girer; deftere bağlanır.
 * Her gerçek çağrının maliyeti `ai_usage`'a yazılır; yazılamazsa sorular
 * kaydedilmez. Gönderilen ve gelen metin, fotoğraf loga YAZILMAZ.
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
/** Bu süreden sonra yeni düzeltme çağrısı başlatılmaz (sunucu süre sınırı). */
const REPAIR_BUDGET_MS = 110_000;

type Photo = {
  data: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
};

type Live = Extract<ProviderChoice, { kind: "claude" } | { kind: "gemini" }>;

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

/**
 * Canlı model çağrısı + harcama kaydı. Harcama yazılamazsa `usageFailed`
 * işaretlenir; çağıran soruları kaydetmez (tavan sayılamayan çağrıyla
 * aşılmasın).
 */
function makeAsk(
  choice: Live,
  adminClient: SupabaseClient,
  organizationId: string,
  state: { usageFailed: boolean; model: string | null }
) {
  return async (
    request: {
      feature: AskFeature | "question_topic";
      system: string;
      user: string;
      schema: Record<string, unknown>;
    },
    photo: Photo | null = null
  ): Promise<unknown> => {
    const result = await callModel(choice, {
      system: request.system,
      user: request.user,
      schema: request.schema,
      photo,
      maxOutputTokens: request.feature === "question_topic" ? 1500 : 8000,
      effort: request.feature === "question_topic" ? "low" : "medium",
      timeoutMs: request.feature === "similar_questions" ? 90_000 : 60_000,
      claudeModel: MODEL,
      claudeFallback: true,
    });
    state.model ??= result.model;
    const { error } = await adminClient.from("ai_usage").insert({
      organization_id: organizationId,
      feature: request.feature,
      model: result.model.slice(0, 80),
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      cost_micro_usd: result.free
        ? 0
        : costMicroUsd(result.model, result.inputTokens, result.outputTokens),
    });
    if (error) {
      console.error(`${TAG} usage write failed`, error.code);
      state.usageFailed = true;
    }
    return result.json;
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

  const startedAt = Date.now();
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
  const modelFailure = (error: unknown): Promise<Response> => {
    const known = error instanceof AiUnavailableError ? error : null;
    console.error(`${TAG} model call failed`, known?.status ?? "network");
    return known?.busy
      ? finish(429, { error: "ai_busy" })
      : finish(502, { error: "ai_unavailable" });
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

  const choice = chooseProvider(name => Deno.env.get(name));
  if (choice.kind === "blocked") {
    console.error(`${TAG} provider blocked`, choice.reason);
    return finish(503, { error: "ai_misconfigured" });
  }
  const live: Live | null = choice.kind === "placeholder" ? null : choice;

  // Fotoğraf yalnız onaylandıysa (konu bulma ve üretim için)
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
  const usage = { usageFailed: false, model: null as string | null };
  const ask = live ? makeAsk(live, adminClient, organizationId, usage) : null;

  const budgetLeft = async (): Promise<boolean | null> => {
    const { data: left, error: budgetError } = await adminClient.rpc(
      "internal_ai_budget_left",
      { target_organization_id: organizationId }
    );
    if (budgetError) {
      console.error(`${TAG} budget check failed`, budgetError.code);
      return null;
    }
    return typeof left === "number" && left > 0;
  };

  // 3. Konu
  let topicKey = isTopicKey(s.konu_anahtari) ? s.konu_anahtari : null;
  const adaylar = topicKey ? [] : readCandidates(s.adaylar);
  if (
    !topicKey &&
    ask &&
    adaylar.length > 0 &&
    similarPayloadHasData(payload, photo !== null)
  ) {
    const left = await budgetLeft();
    if (left === null) return finish(500, { error: "questions_failed" });
    if (!left) return finish(429, { error: "budget_exhausted" });
    try {
      const raw = await ask(
        {
          feature: "question_topic",
          system: TOPIC_SYSTEM_PROMPT,
          user: topicUserMessage(payload, adaylar),
          schema: TOPIC_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
        photo
      );
      topicKey = pickTopicKey(
        ((raw ?? {}) as Record<string, unknown>).konu,
        adaylar
      );
    } catch (error) {
      return modelFailure(error);
    }
    if (usage.usageFailed) return finish(500, { error: "questions_failed" });
    const name = topicKey ? candidateTopicName(topicKey, adaylar) : null;
    if (name) {
      const { error: fillError } = await adminClient.rpc(
        "internal_fill_mistake_topic",
        { target_entry_id: input.entryId, new_topic: name }
      );
      // Deftere yazılamazsa akış sürer; konu soruyla birlikte saklanır.
      if (fillError) console.error(`${TAG} topic fill failed`, fillError.code);
    }
  }

  // 4. Havuz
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
    // Havuz okunamazsa üretime düşülür; hata kullanıcıya yansımaz.
    if (pickError) console.error(`${TAG} pool pick failed`, pickError.code);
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

  // 5. Günlük sınır, bilgi, bütçe, üretim
  if (typeof s.bugun !== "number" || s.bugun >= DAILY_LIMIT) {
    return finish(429, { error: "daily_limit", limit: DAILY_LIMIT });
  }
  if (!similarPayloadHasData(payload, photo !== null)) {
    return finish(422, { error: "not_enough_data" });
  }

  if (!ask) {
    // Yer tutucu: doğrulama ve havuz yok.
    const check = checkSimilarQuestions(placeholderSimilarQuestions(payload));
    if (!check.ok) {
      console.error(`${TAG} output rejected`, check.reason);
      return finish(502, { error: "questions_rejected" });
    }
    const saved = await saveQuestions(adminClient, {
      organizationId,
      studentId,
      entryId: input.entryId,
      viewerId: userData.user.id,
      sorular: check.questions.sorular,
      model: PLACEHOLDER_MODEL,
      usedPhoto: false,
      fromPool: false,
      topicKey,
    });
    return saved
      ? finish(200, { status: "created" })
      : finish(500, { error: "questions_failed" });
  }

  const left = await budgetLeft();
  if (left === null) return finish(500, { error: "questions_failed" });
  if (!left) return finish(429, { error: "budget_exhausted" });

  // Bu kayıt için daha önce verilen sorular: "Yeni sorular üret" aynılarını
  // getirmesin (2026-12-24 denemesinde model aynı soruyu üç kez yazdı).
  const { data: earlier, error: earlierError } = await adminClient
    .from("ai_similar_questions")
    .select("content")
    .eq("mistake_entry_id", input.entryId)
    .order("created_at", { ascending: false })
    .limit(3);
  if (earlierError) {
    console.error(`${TAG} earlier read failed`, earlierError.code);
  }
  const onceki = previousQuestions(earlier);

  let raw: unknown;
  try {
    raw = await ask(
      {
        feature: "similar_questions",
        system: SIMILAR_SYSTEM_PROMPT,
        user: similarUserMessage(payload, adaylar, onceki),
        schema: SIMILAR_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
      photo
    );
  } catch (error) {
    return modelFailure(error);
  }
  topicKey ??= pickTopicKey(
    ((raw ?? {}) as Record<string, unknown>).konu,
    adaylar
  );

  // 6. Denetim, kör çözüm, düzeltme, basamağı baştan üretme
  const { drafts, reasons } = draftsFrom(raw);
  for (const reason of reasons) {
    console.error(`${TAG} draft rejected`, reason);
  }
  const askWithPhoto: Ask = request => ask(request, photo);
  const { accepted, dropped } = await verifyAndRepair(
    askWithPhoto,
    drafts,
    payload,
    {
      deadline: startedAt + REPAIR_BUDGET_MS,
      previous: onceki,
      now: () => Date.now(),
      onReject: (stage, reason) =>
        console.error(`${TAG} ${stage} rejected`, reason),
    }
  );
  if (usage.usageFailed) return finish(500, { error: "questions_failed" });
  for (const step of dropped) {
    console.error(`${TAG} step dropped`, step);
  }
  if (accepted.length === 0) {
    return finish(502, { error: "questions_rejected" });
  }

  // 7. Havuz ve kayıt
  let sorular: (SimilarQuestion & Partial<PoolQuestion>)[] = accepted;
  const model = usage.model ?? "bilinmiyor";
  if (topicKey) {
    // Aynı metinli soru havuzda varsa yenisi eklenmez, var olan kullanılır.
    const { error: poolError } = await adminClient
      .from("question_pool_items")
      .upsert(
        accepted.map(row => ({
          organization_id: organizationId,
          ...topicColumns(topicKey),
          step: row.basamak,
          content: row,
          model: model.slice(0, 80),
          verify_status: "passed",
        })),
        { onConflict: "organization_id,question_hash", ignoreDuplicates: true }
      );
    const hashes = await Promise.all(
      accepted.map(row => questionHash(row.soru))
    );
    const { data: poolRows, error: readError } = poolError
      ? { data: null, error: poolError }
      : await adminClient
          .from("question_pool_items")
          .select("id, question_hash")
          .eq("organization_id", organizationId)
          .in("question_hash", hashes);
    if (readError || !poolRows) {
      // Havuza yazılamazsa sorular yine öğrenciye gösterilir.
      console.error(`${TAG} pool write failed`, readError?.code);
    } else {
      const byHash = new Map(
        (poolRows as { id: string; question_hash: string }[]).map(row => [
          row.question_hash,
          row.id,
        ])
      );
      sorular = accepted.map((row, index) => {
        const id = byHash.get(hashes[index]);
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
    model,
    usedPhoto: photo !== null,
    fromPool: false,
    topicKey,
  });
  if (!saved) return finish(500, { error: "questions_failed" });

  return finish(200, { status: "created" });
});

/** Havuzdaki `question_hash` ile aynı: soru metninin SHA-256'sı (onaltılık). */
async function questionHash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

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
    if (viewError) {
      console.error(`${TAG} pool view write failed`, viewError.code);
    }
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
