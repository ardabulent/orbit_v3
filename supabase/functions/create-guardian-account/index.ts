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
 * Veli hesabı oluştur (G1b-1, 2026-12-06).
 *
 * Öğrencinin kendisi (Ayarlar) ya da kurum yöneticisi (öğrenci detayı)
 * çağırır: velinin adı ve telefonu. Öğrenci başına tek veli hesabı. Kural ve
 * yetki SQL'dedir (`internal_prepare_guardian_account`,
 * `internal_finish_guardian_account`); bu dosyadaki hiçbir kontrol güvenlik
 * sınırı değildir — `adminClient` service_role taşır.
 *
 * Akış: hazırlık (yetki, tek hesap kuralı, veli kaydı, kişi kodu) → auth
 * kullanıcısı (kimsenin bilmediği rastgele şifre; yanıt dönmez) → tamamlama
 * (veli rolü, süresiz ilk giriş kilidi, veli kaydına bağ). Veli ilk girişte
 * öğrencinin numarasını, "Veli" seçimini ve şifre yerine telefonunu yazar.
 * Kardeşin velisinin hesabı zaten varsa hesap açılmaz, öğrenci bağlanır.
 */

const requestSchema = z.object({
  // Verilmezse çağıranın kendi öğrenci kaydı (öğrencinin Ayarlar'ı).
  studentId: z.string().uuid().optional(),
  fullName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
});

const MAX_ATTEMPTS = 5;

type Prepared = {
  status: "create" | "linked";
  organization_id: string;
  organization_code: number | null;
  person_code: number | null;
  guardian_id: string;
  branch_id: string | null;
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

  const guard = await beginFunctionCall(
    adminClient,
    "create-guardian-account",
    userData.user.id,
    idempotencyKeyFrom(request),
    "[create-guardian-account]",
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
    finishFunctionCall(
      adminClient,
      guard.callId,
      outcome,
      "[create-guardian-account]"
    );

  // Yalnız kayıt bulunur; yetkiyi SQL denetler (öğrencinin kendisi mi).
  let studentId = input.studentId ?? null;
  if (!studentId) {
    const { data: own, error: ownError } = await adminClient
      .from("students")
      .select("id")
      .eq("auth_user_id", userData.user.id)
      .is("archived_at", null)
      .order("created_at")
      .limit(1)
      .maybeSingle<{ id: string }>();
    if (ownError) {
      await finish({ failed: "own_student" });
      console.error("[create-guardian-account] own student lookup failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }
    if (!own) {
      await finish({ failed: "no_student" });
      return jsonResponse({ error: "forbidden" }, 403, origin);
    }
    studentId = own.id;
  }

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const { data: prepared, error: prepareError } = await adminClient
      .rpc("internal_prepare_guardian_account", {
        caller_user_id: userData.user.id,
        target_student_id: studentId,
        guardian_name: input.fullName,
        guardian_phone: input.phone,
      })
      .maybeSingle<Prepared>();

    if (prepareError || !prepared) {
      await finish({ failed: "prepare" });
      if (prepareError?.code === "42501") {
        return jsonResponse({ error: "forbidden" }, 403, origin);
      }
      if (prepareError?.code === "P0001") {
        // Kullanıcıya gösterilecek kural cümlesi (ör. "zaten var");
        // kişisel veri taşımaz, telefonu tekrar etmez.
        return jsonResponse(
          { error: "rule", message: prepareError.message },
          409,
          origin
        );
      }
      console.error("[create-guardian-account] prepare failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }

    if (prepared.status === "linked") {
      await finish({ linked: true });
      return jsonResponse({ data: { linked: true } }, 200, origin);
    }

    if (prepared.organization_code === null || prepared.person_code === null) {
      await finish({ failed: "slot" });
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }

    const loginNumber = `${prepared.organization_code}${prepared.person_code}`;
    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email: syntheticEmailFor(loginNumber),
        // Kimseye gösterilmez; veli ilk girişte kendi şifresini belirler.
        password: generateTemporaryPassword(),
        email_confirm: true,
        user_metadata: { full_name: input.fullName },
      });
    const collided =
      createError?.code === "email_exists" || (createError?.status ?? 0) >= 500;
    if (collided && attempt < MAX_ATTEMPTS) {
      console.warn("[create-guardian-account] person code collision, retrying");
      continue;
    }
    if (createError || !created.user) {
      await finish({ failed: "auth_user" });
      console.error("[create-guardian-account] auth user creation failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }

    const { error: finishError } = await adminClient.rpc(
      "internal_finish_guardian_account",
      {
        caller_user_id: userData.user.id,
        target_student_id: studentId,
        target_guardian_id: prepared.guardian_id,
        member_user_id: created.user.id,
        member_person_code: prepared.person_code,
        login_number: loginNumber,
      }
    );
    if (finishError) {
      const { error: cleanupError } = await adminClient.auth.admin.deleteUser(
        created.user.id
      );
      if (cleanupError) {
        console.error("[create-guardian-account] auth user cleanup failed");
      }
      if (finishError.code === "23505" && attempt < MAX_ATTEMPTS) {
        console.warn(
          "[create-guardian-account] person code collision, retrying"
        );
        continue;
      }
      await finish({ failed: "membership" });
      console.error("[create-guardian-account] membership creation failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }

    await finish({ created: true });
    return jsonResponse({ data: { created: true } }, 200, origin);
  }

  await finish({ failed: "attempts" });
  return jsonResponse({ error: "service_unavailable" }, 503, origin);
});
