#!/usr/bin/env node
// Öğretmen toplu hesap zinciri (2026-12-17, kurum sahibi kararı):
// HTTP → JWT → stage_teacher_import → create-teachers-bulk → RLS ile bekleyen
// kayıt okuma → hesap → üyelik + branş + bekleyen kaydın silinmesi (tek işlem).
//
// Neden pgTAP değil: auth kullanıcısı GoTrue API'siyle açılıyor (bkz.
// bulk_accounts_chain.mjs). Bu test GERÇEK satır yazar; başta ve sonda temizler.
//
// Ölçtükleri — fonksiyonun güvenlik iddiaları:
//   1. Yönetici 12 öğretmeni bekleyen olarak kaydeder.
//   2. ⛔ Öğretmen çağırırsa 403, hiçbir hesap açılmaz.
//   3. ⛔ Başka kurumun yöneticisi: kayıtlar görünmez → not_found, hesap yok.
//   4. ⛔ 11 kimlik → 400 (parti en çok 10).
//   5. Yönetici ilk 10'a hesap açar: öğretmen rolü, kayıttaki ad, branş verilmiş,
//      bekleyen kayıtlar silinmiş.
//   6. ⛔ Aynı 10 kimlik yeni anahtarla: hepsi not_found, üye sayısı değişmez.
//   7. Kalan 2 açılır; aynı anahtarla tekrar işi yinelemez.
//
// Kullanım (depo kökünden, `supabase start` ayaktayken):
//   node supabase/tests/functions/teacher_bulk_chain.mjs

import { execSync } from "node:child_process";

const cli =
  process.env.SUPABASE_CLI ||
  (() => {
    try {
      execSync("supabase --version", { stdio: "ignore" });
      return "supabase";
    } catch {
      return "npx --yes supabase";
    }
  })();
const env = Object.fromEntries(
  execSync(`${cli} status -o env`, { encoding: "utf8" })
    .split(/\r?\n/)
    .map(line => line.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(m => [m[1], m[2]])
);
const API = env.API_URL;
const ANON = env.ANON_KEY || env.PUBLISHABLE_KEY;
const SERVICE = env.SERVICE_ROLE_KEY || env.SECRET_KEY;
if (!API || !ANON || !SERVICE) throw new Error("supabase status okunamadı");

const PASSWORD = "Orbit2026Test";
const ORG = { code: 9904, slug: "orbit-ogretmen-zincir" };
const FOREIGN = { code: 9905, slug: "orbit-ogretmen-yabanci" };
const svc = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };

function fail(message) {
  console.error(`HATA: ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

// `token` verilmezse service_role; verilirse o kullanıcı olarak (RLS altında).
// Kurum verisi (öğrenci, veli, bağ) yönetici olarak yazılır: CI'daki eski CLI
// sürümünde service_role `search_fold`'u çalıştıramıyor (canlıda ve yerelde
// varsayılan yetkiyle çalıştırıyor) — test o farka bağlı kalmasın, 2026-10-23.
async function rest(method, path, body, token) {
  const response = await fetch(`${API}/rest/v1/${path}`, {
    method,
    headers: {
      ...(token ? { apikey: ANON, Authorization: `Bearer ${token}` } : svc),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok)
    fail(`${method} ${path}: HTTP ${response.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function createAuthUser(email) {
  const response = await fetch(`${API}/auth/v1/admin/users`, {
    method: "POST",
    headers: { ...svc, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }),
  });
  const user = await response.json();
  if (!user.id) fail(`auth kullanıcısı açılamadı: ${email}`);
  return user.id;
}

async function signIn(email) {
  const response = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const session = await response.json();
  if (!session.access_token) fail(`giriş yapılamadı: ${email}`);
  return session.access_token;
}

async function bulk(token, pendingTeacherIds, key) {
  const response = await fetch(`${API}/functions/v1/create-teachers-bulk`, {
    method: "POST",
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ pendingTeacherIds }),
  });
  return { status: response.status, body: await response.json() };
}

async function cleanup() {
  for (const org of [ORG, FOREIGN]) {
    const [row] = await rest(
      "GET",
      `organizations?code=eq.${org.code}&select=id`
    );
    if (!row) continue;
    const members = await rest(
      "GET",
      `organization_memberships?organization_id=eq.${row.id}&select=user_id`
    );
    // teacher_subjects üye/ders silinince, pending_teachers kurum silinince
    // kendiliğinden gider (service_role'ün bu iki tabloya doğrudan izni yok).
    for (const table of [
      "subjects",
      "audit_events",
      "organization_memberships",
      "branches",
    ])
      await rest("DELETE", `${table}?organization_id=eq.${row.id}`);
    await rest("DELETE", `organizations?id=eq.${row.id}`);
    for (const { user_id: id } of members) {
      await rest("DELETE", `internal_function_calls?caller_user_id=eq.${id}`);
      await fetch(`${API}/auth/v1/admin/users/${id}`, {
        method: "DELETE",
        headers: svc,
      });
    }
  }
}

const memberCount = async orgId =>
  (
    await rest(
      "GET",
      `organization_memberships?organization_id=eq.${orgId}&select=id`
    )
  ).length;

async function setupOrg(org, name) {
  const [o] = await rest("POST", "organizations", {
    name,
    slug: org.slug,
    code: org.code,
  });
  const [b] = await rest("POST", "branches", {
    organization_id: o.id,
    name: "Merkez",
    is_default: true,
  });
  return { orgId: o.id, branchId: b.id };
}

try {
  await cleanup();
  console.log("0/7 temiz başlangıç");

  const { orgId, branchId } = await setupOrg(ORG, "Öğretmen Zincir Dershanesi");
  const foreign = await setupOrg(FOREIGN, "Yabancı Dershane");

  const adminEmail = `${ORG.code}1000@orbit.invalid`;
  const teacherEmail = `${ORG.code}1001@orbit.invalid`;
  const adminId = await createAuthUser(adminEmail);
  const teacherId = await createAuthUser(teacherEmail);
  await rest("POST", "organization_memberships", [
    {
      organization_id: orgId,
      branch_id: null,
      user_id: adminId,
      role: "admin",
      status: "active",
      person_code: 1000,
    },
    {
      organization_id: orgId,
      branch_id: branchId,
      user_id: teacherId,
      role: "teacher",
      status: "active",
      person_code: 1001,
    },
  ]);
  const foreignAdminEmail = `${FOREIGN.code}1000@orbit.invalid`;
  const foreignAdminId = await createAuthUser(foreignAdminEmail);
  await rest("POST", "organization_memberships", [
    {
      organization_id: foreign.orgId,
      branch_id: null,
      user_id: foreignAdminId,
      role: "admin",
      status: "active",
      person_code: 1000,
    },
  ]);

  const adminToken = await signIn(adminEmail);
  const teacherToken = await signIn(teacherEmail);
  const foreignAdminToken = await signIn(foreignAdminEmail);
  const [subject] = await rest(
    "POST",
    "subjects",
    {
      organization_id: orgId,
      name: "Matematik",
    },
    adminToken
  );

  // 1 · Bekleyen öğretmenler
  const staged = await rest(
    "POST",
    "rpc/stage_teacher_import",
    {
      p_organization_id: orgId,
      p_rows: Array.from({ length: 12 }, (_, i) => ({
        full_name: `Zincir Öğretmen ${i + 1}`,
        subject_ids: i === 0 ? [subject.id] : [],
      })),
    },
    adminToken
  );
  if (!Array.isArray(staged) || staged.length !== 12)
    fail(
      `12 bekleyen öğretmen beklenirdi: ${JSON.stringify(staged).slice(0, 200)}`
    );
  const ids = staged.map(item => item.id);
  console.log("1/7 yönetici 12 öğretmeni bekleyen olarak kaydetti");

  // 2 · Öğretmen
  const before = await memberCount(orgId);
  const asTeacher = await bulk(
    teacherToken,
    ids.slice(0, 10),
    `ogr-t-${Date.now()}`
  );
  if (asTeacher.status !== 403 || asTeacher.body?.error !== "forbidden")
    fail(`öğretmen 403 forbidden beklenirdi, HTTP ${asTeacher.status}`);
  if ((await memberCount(orgId)) !== before) fail("öğretmen hesap açtı");
  console.log("2/7 ⛔ öğretmen 403 aldı, hesap açılmadı");

  // 3 · Başka kurumun yöneticisi
  const asForeign = await bulk(
    foreignAdminToken,
    ids.slice(0, 10),
    `ogr-y-${Date.now()}`
  );
  const foreignItems = asForeign.body?.data?.items ?? [];
  if (
    asForeign.status !== 200 ||
    foreignItems.length !== 10 ||
    foreignItems.some(i => i.status !== "not_found")
  )
    fail(
      `başka kurum: hepsi not_found beklenirdi ${JSON.stringify(asForeign.body).slice(0, 200)}`
    );
  if ((await memberCount(orgId)) !== before)
    fail("başka kurumun yöneticisi hesap açtı");
  console.log("3/7 ⛔ başka kurumun yöneticisi kayıtları göremedi");

  // 4 · Parti sınırı
  const tooMany = await bulk(
    adminToken,
    ids.slice(0, 11),
    `ogr-11-${Date.now()}`
  );
  if (tooMany.status !== 400)
    fail(`11 kimlik 400 beklenirdi, HTTP ${tooMany.status}`);
  console.log("4/7 ⛔ 11 kimlik reddedildi");

  // 5 · Yönetici ilk 10
  const first = await bulk(adminToken, ids.slice(0, 10), `ogr-a-${Date.now()}`);
  const items = first.body?.data?.items ?? [];
  if (
    first.status !== 200 ||
    items.filter(i => i.status === "created").length !== 10
  )
    fail(
      `10 hesap beklenirdi: HTTP ${first.status} ${JSON.stringify(first.body).slice(0, 300)}`
    );
  if (JSON.stringify(first.body).includes("temporary_password"))
    fail("yanıt şifre taşıyor");
  const opened = await rest(
    "GET",
    `organization_memberships?organization_id=eq.${orgId}&role=eq.teacher&select=id`
  );
  if (opened.length !== 11)
    fail(`11 öğretmen üyeliği beklenirdi, ${opened.length}`);
  // Branş: iz defterindeki teacher_subjects.changed kaydından (service_role'ün
  // teacher_subjects'e doğrudan izni yok, 2026-12-17 CI).
  const firstMembership = items.find(
    i => i.fullName === "Zincir Öğretmen 1"
  )?.membership_id;
  const subjectEvents = await rest(
    "GET",
    `audit_events?organization_id=eq.${orgId}&action=eq.teacher_subjects.changed&select=entity_id,metadata`
  );
  if (
    subjectEvents.length !== 1 ||
    subjectEvents[0].entity_id !== firstMembership ||
    !(subjectEvents[0].metadata?.subject_ids ?? []).includes(subject.id) ||
    subjectEvents[0].metadata?.added !== 1
  )
    fail(`branş tek öğretmene verilmeliydi: ${JSON.stringify(subjectEvents)}`);
  const left = await rest(
    "GET",
    `pending_teachers?organization_id=eq.${orgId}&select=id`,
    undefined,
    adminToken
  );
  if (left.length !== 2) fail(`2 bekleyen kalmalıydı, ${left.length}`);
  console.log(
    "5/7 10 öğretmen açıldı; ad, rol ve branş doğru; bekleyen kayıtlar silindi"
  );

  // 6 · Aynı kimlikler yeni anahtarla
  const count = await memberCount(orgId);
  const again = await bulk(adminToken, ids.slice(0, 10), `ogr-b-${Date.now()}`);
  if ((again.body?.data?.items ?? []).some(i => i.status === "created"))
    fail("aynı bekleyen kayda ikinci hesap açıldı");
  if ((await memberCount(orgId)) !== count) fail("üye sayısı değişti");
  console.log("6/7 ⛔ aynı kayda ikinci hesap açılmadı");

  // 7 · Kalan 2 + tekrar
  const key = `ogr-c-${Date.now()}`;
  const rest2 = await bulk(adminToken, ids.slice(10), key);
  if (
    (rest2.body?.data?.items ?? []).filter(i => i.status === "created")
      .length !== 2
  )
    fail(`kalan 2 açılmalıydı: ${JSON.stringify(rest2.body).slice(0, 200)}`);
  const afterRest = await memberCount(orgId);
  const replay = await bulk(adminToken, ids.slice(10), key);
  if (!replay.body?.data?.replayed) fail("aynı anahtarla tekrar işi yineledi");
  if ((await memberCount(orgId)) !== afterRest) fail("tekrar hesap açtı");
  console.log("7/7 kalan 2 açıldı; tekrar istek işi yinelemedi");

  console.log("Öğretmen toplu hesap zinciri uçtan uca çalışıyor.");
} finally {
  await cleanup().catch(error => console.error("temizlik:", error.message));
  console.log("Test verisi temizlendi.");
}
