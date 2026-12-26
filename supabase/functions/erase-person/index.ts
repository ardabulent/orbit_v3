import { createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import {
  beginFunctionCall,
  finishFunctionCall,
  idempotencyKeyFrom,
} from "../_shared/requestGuard.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";
import { tokenRejection } from "../_shared/tokenCheck.ts";

/**
 * Kurum yöneticisi, kurumdan çıkarılmış bir kişinin kişisel verisini kalıcı
 * siler (7.3, 2026-12-12; KVKK silme talebi). Kayıtlar (yoklama, sınav, ödev,
 * ödeme) adsız kalır. Kurallar SQL'de: `internal_erasure_check` ve
 * `internal_erase_person`.
 *
 * Bu fonksiyonun var olma sebebi yanlış defteri fotoğraflarıdır: depo
 * dosyaları SQL'den silinemez (`protect_objects_delete`). Sıra:
 *   1. Ön kontrol (yetki, arşiv, ad onayı) — fotoğraf yollarını döner.
 *   2. Fotoğraflar silinir. Biri bile silinemezse veritabanına dokunulmaz;
 *      yönetici yeniden dener (silinen fotoğraf yeniden aranmaz).
 *   3. Kişisel veri silinir.
 * Dosya adları ve kişinin adı loga yazılmaz.
 */

const requestSchema = z.object({
  kind: z.enum(["student", "guardian", "member"]),
  id: z.string().uuid(),
  confirmName: z.string().trim().min(1).max(200),
});

const PHOTO_BUCKET = "mistake-photos";
const PAGE = 100;

function refusal(
  error: { code?: string; message?: string },
  origin: string | null
) {
  const code = error.code ?? "unknown";
  const status =
    code === "42501"
      ? 403
      : code === "23503"
        ? 404
        : code === "22023"
          ? 422
          : 500;
  // 22023, 42501 ve 23503'ün metni SQL'in Türkçe cümlesidir (ad yok).
  const message =
    status === 500
      ? null
      : typeof error.message === "string"
        ? error.message
        : null;
  return jsonResponse(
    { error: status === 500 ? "erase_failed" : "erase_refused", code, message },
    status,
    origin
  );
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
    "erase-person",
    userData.user.id,
    idempotencyKeyFrom(request),
    "[erase-person]",
    authorization
  );
  if (guard.kind === "replay") {
    return jsonResponse(
      { data: { replayed: true, ...(guard.outcome ?? {}) } },
      200,
      origin
    );
  }
  if (guard.kind === "password_locked") {
    return jsonResponse({ error: "password_change_required" }, 403, origin);
  }
  if (guard.kind === "in_progress") {
    return jsonResponse({ error: "request_in_progress" }, 409, origin);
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

  const args = {
    caller_user_id: userData.user.id,
    target_kind: input.kind,
    target_id: input.id,
    confirm_name: input.confirmName,
  };

  // 1. Ön kontrol
  const { data: check, error: checkError } = await adminClient.rpc(
    "internal_erasure_check",
    args
  );
  if (checkError) {
    await finishFunctionCall(
      adminClient,
      guard.callId,
      { erased: false, code: checkError.code ?? "unknown" },
      "[erase-person]"
    );
    return refusal(checkError, origin);
  }

  // 2. Fotoğraflar
  const paths = Array.isArray((check as { photo_paths?: unknown }).photo_paths)
    ? ((check as { photo_paths: unknown[] }).photo_paths.filter(
        path => typeof path === "string"
      ) as string[])
    : [];
  const bucket = adminClient.storage.from(PHOTO_BUCKET);
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error: removeError } = await bucket.remove(
      paths.slice(i, i + PAGE)
    );
    if (removeError) {
      console.error("[erase-person] photo removal failed; nothing erased");
      await finishFunctionCall(
        adminClient,
        guard.callId,
        { erased: false, code: "files_not_deleted" },
        "[erase-person]"
      );
      return jsonResponse({ error: "files_not_deleted" }, 502, origin);
    }
  }

  // 3. Kişisel veri
  const { data: outcome, error: eraseError } = await adminClient.rpc(
    "internal_erase_person",
    args
  );
  if (eraseError) {
    await finishFunctionCall(
      adminClient,
      guard.callId,
      { erased: false, code: eraseError.code ?? "unknown" },
      "[erase-person]"
    );
    return refusal(eraseError, origin);
  }

  const result = {
    erased: true,
    photos: paths.length,
    ...(outcome as Record<string, unknown>),
  };
  await finishFunctionCall(adminClient, guard.callId, result, "[erase-person]");
  return jsonResponse({ data: result }, 200, origin);
});
