import { createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import { syntheticEmailFor } from "../_shared/syntheticEmail.ts";
import { generateTemporaryPassword } from "../_shared/temporaryPassword.ts";
import {
  beginFunctionCall,
  finishFunctionCall,
  idempotencyKeyFrom,
} from "../_shared/requestGuard.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";
import { tokenRejection } from "../_shared/tokenCheck.ts";

/**
 * Kurum kurulum erişimi (K2b, 2026-12-07; DECISION_LOG "Kurum kurulum
 * erişimi"). Yalnız platform operatörü çağırır; operatör kontrolü ve bütün
 * kurallar SQL'dedir (`internal_prepare_setup_access`,
 * `internal_start_setup_access`, `internal_setup_access_login`). Bu dosyadaki
 * hiçbir kontrol güvenlik sınırı değildir — `adminClient` service_role taşır.
 *
 * `start`: kurumda "ORBIT Kurulum (operatör)" adlı ayrı bir yönetici hesabı
 * açar (kimsenin bilmediği rastgele şifre; yanıt dönmez), 7 günlük erişimi
 * ve iki denetim kaydını yazar. Sözleşme bilgisi zorunlu.
 *
 * `enter` ("Kuruma geç"): açık erişimin hesabı için tek kullanımlık oturum
 * bağlantısı üretir (`admin.generateLink`, posta göndermez); tarayıcı onu
 * `verifyOtp` ile oturuma çevirir. Girişler kurumun denetim kaydına düşer.
 */

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    organizationId: z.string().uuid(),
    contract: z.string().trim().min(3).max(200),
  }),
  z.object({
    action: z.literal("enter"),
    organizationId: z.string().uuid(),
  }),
]);

const MAX_ATTEMPTS = 5;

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
  const operatorId = userData.user.id;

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
    "setup-access",
    operatorId,
    idempotencyKeyFrom(request),
    "[setup-access]",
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
  const finish = (outcome: Record<string, unknown>) =>
    finishFunctionCall(adminClient, guard.callId, outcome, "[setup-access]");

  const ruleOrFail = async (
    error: { code?: string; message?: string } | null,
    step: string
  ) => {
    await finish({ failed: step });
    if (error?.code === "42501") {
      return jsonResponse({ error: "forbidden" }, 403, origin);
    }
    if (error?.code === "P0001") {
      // Kural cümlesi (ör. "açık erişim zaten var"); kişisel veri taşımaz.
      return jsonResponse(
        { error: "rule", message: error.message },
        409,
        origin
      );
    }
    console.error(`[setup-access] ${step} failed`);
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  };

  if (input.action === "enter") {
    const { data: email, error } = await adminClient.rpc(
      "internal_setup_access_login",
      {
        operator_user_id: operatorId,
        target_organization_id: input.organizationId,
      }
    );
    if (error || typeof email !== "string") {
      return ruleOrFail(error, "enter");
    }
    const { data: link, error: linkError } =
      await adminClient.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) {
      await finish({ failed: "link" });
      console.error("[setup-access] link generation failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }
    // Jeton kayda yazılmaz: tekrar edilen istek yeni bağlantı almaz.
    await finish({ entered: true });
    return jsonResponse({ data: { tokenHash } }, 200, origin);
  }

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const { data: slot, error: slotError } = await adminClient
      .rpc("internal_prepare_setup_access", {
        operator_user_id: operatorId,
        target_organization_id: input.organizationId,
      })
      .maybeSingle<{ organization_code: number; person_code: number }>();
    if (slotError || !slot) {
      return ruleOrFail(slotError, "prepare");
    }

    const loginNumber = `${slot.organization_code}${slot.person_code}`;
    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email: syntheticEmailFor(loginNumber),
        // Kimseye gösterilmez; giriş yalnız "Kuruma geç" bağlantısıyla.
        password: generateTemporaryPassword(),
        email_confirm: true,
        user_metadata: { full_name: "ORBIT Kurulum" },
      });
    const collided =
      createError?.code === "email_exists" || (createError?.status ?? 0) >= 500;
    if (collided && attempt < MAX_ATTEMPTS) {
      console.warn("[setup-access] person code collision, retrying");
      continue;
    }
    if (createError || !created.user) {
      await finish({ failed: "auth_user" });
      console.error("[setup-access] auth user creation failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }

    const { error: startError } = await adminClient.rpc(
      "internal_start_setup_access",
      {
        operator_user_id: operatorId,
        target_organization_id: input.organizationId,
        setup_user_id: created.user.id,
        setup_person_code: slot.person_code,
        login_number: loginNumber,
        contract_reference: input.contract,
      }
    );
    if (startError) {
      const { error: cleanupError } = await adminClient.auth.admin.deleteUser(
        created.user.id
      );
      if (cleanupError) {
        console.error("[setup-access] auth user cleanup failed");
      }
      if (startError.code === "23505" && attempt < MAX_ATTEMPTS) {
        console.warn("[setup-access] collision, retrying");
        continue;
      }
      return ruleOrFail(startError, "start");
    }

    await finish({ started: true });
    return jsonResponse({ data: { started: true } }, 200, origin);
  }

  await finish({ failed: "attempts" });
  return jsonResponse({ error: "service_unavailable" }, 503, origin);
});
