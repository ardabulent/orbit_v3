import { createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import { createMemberAccount } from "../_shared/memberAccount.ts";
import {
  beginFunctionCall,
  finishFunctionCall,
  idempotencyKeyFrom,
} from "../_shared/requestGuard.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";
import { tokenRejection } from "../_shared/tokenCheck.ts";

/**
 * Bekleyen öğretmen kayıtlarına toplu giriş hesabı açar (2026-12-17, kurum
 * sahibi kararı; DECISION_LOG — "Öğretmen toplu hesap").
 *
 * `create-members-bulk` ile aynı güvenlik biçimi:
 *
 *   * AD ALMAZ, bekleyen kayıt kimliği alır. Ad ve branşlar kayıttan okunur;
 *     kayıtları yalnız yönetici yazar (`stage_teacher_import`) ve görür (RLS).
 *     Göremediği kayda hesap açamaz.
 *   * Hesap açılınca bekleyen kayıt aynı SQL işleminde silinir
 *     (`internal_create_membership_for_pending_teacher`); aynı kayda ikinci
 *     hesap açılamaz.
 *   * Bir çağrıda en çok 10 öğretmen; hız sınırı çağrı başına
 *     (`internal_begin_function_call`, 100/saat → saatte 1.000 öğretmen).
 *
 * Yalnız "hazırla" kipi: şifre üretilip gösterilmez, hesap süresiz ilk giriş
 * kilidiyle açılır; öğretmen numara + kurumun ilk giriş koduyla girer
 * (G1a). Kapı defterine yalnız sayılar gider.
 */
const MAX_TEACHERS = 10;

const requestSchema = z.object({
  pendingTeacherIds: z.array(z.string().uuid()).min(1).max(MAX_TEACHERS),
});

type ItemResult = {
  pendingTeacherId: string;
  fullName: string;
  status: "created" | "not_found" | "failed";
  login_number?: string;
  membership_id?: string;
  error?: string;
};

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
  // Bekleyen kayıtlar ÇAĞIRANIN yetkisiyle okunur: RLS karar verir.
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  const guard = await beginFunctionCall(
    adminClient,
    "create-teachers-bulk",
    userData.user.id,
    idempotencyKeyFrom(request),
    "[create-teachers-bulk]",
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

  // Kapı: hesap açma yetkisi `internal_allocate_member_slot` ile aynı kural —
  // etkin yönetici üyeliği. Asıl karar SQL'de; bu yalnız yanıtı 403 yapar.
  const { data: adminMembership, error: adminError } = await adminClient
    .from("organization_memberships")
    .select("id")
    .eq("user_id", userData.user.id)
    .eq("role", "admin")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (adminError) {
    console.error("[create-teachers-bulk] admin membership read failed");
    await finishFunctionCall(
      adminClient,
      guard.callId,
      { failed: "read" },
      "[create-teachers-bulk]"
    );
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }
  if (!adminMembership) {
    await finishFunctionCall(
      adminClient,
      guard.callId,
      { failed: "forbidden" },
      "[create-teachers-bulk]"
    );
    return jsonResponse({ error: "forbidden" }, 403, origin);
  }

  const ids = [...new Set(input.pendingTeacherIds)];
  const { data: rows, error: rowsError } = await userClient
    .from("pending_teachers")
    .select("id, organization_id, full_name")
    .in("id", ids);
  if (rowsError) {
    console.error("[create-teachers-bulk] pending teachers read failed");
    await finishFunctionCall(
      adminClient,
      guard.callId,
      { failed: "read" },
      "[create-teachers-bulk]"
    );
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }

  type PendingRow = { id: string; organization_id: string; full_name: string };
  const byId = new Map(
    ((rows ?? []) as PendingRow[]).map(row => [row.id, row])
  );
  const results: ItemResult[] = [];

  for (const id of ids) {
    const row = byId.get(id);
    if (!row) {
      // Görünmeyen ya da zaten hesabı açılmış (silinmiş) kayıt.
      results.push({ pendingTeacherId: id, fullName: "", status: "not_found" });
      continue;
    }
    const account = await createMemberAccount(
      adminClient,
      userData.user.id,
      {
        fullName: row.full_name,
        role: "teacher",
        branchId: null,
        firstLogin: true,
        pendingTeacher: { id: row.id, organizationId: row.organization_id },
      },
      "[create-teachers-bulk]"
    );
    if (!account.ok) {
      results.push({
        pendingTeacherId: id,
        fullName: row.full_name,
        status: account.error === "not_found" ? "not_found" : "failed",
        error: account.error,
      });
      // Yetkisiz çağıran ilk kalemde reddedilir; kalanını denemek boşa iş.
      if (account.error === "forbidden") break;
      continue;
    }
    results.push({
      pendingTeacherId: id,
      fullName: row.full_name,
      status: "created",
      login_number: account.loginNumber,
      membership_id: account.membershipId,
    });
  }

  const count = (status: ItemResult["status"]) =>
    results.filter(result => result.status === status).length;
  await finishFunctionCall(
    adminClient,
    guard.callId,
    {
      created: count("created"),
      not_found: count("not_found"),
      failed: count("failed"),
    },
    "[create-teachers-bulk]"
  );

  return jsonResponse({ data: { items: results } }, 200, origin);
});
