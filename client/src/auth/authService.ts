import type { User } from "@supabase/auth-js";
import type { EducationRole } from "@/components/educationAccess";
import { supabase } from "@/lib/supabaseClient";
import type {
  AuthIdentity,
  MembershipIdentity,
  PlatformOperatorIdentity,
} from "./types";

const educationRoles = new Set<EducationRole>([
  "admin",
  "teacher",
  "student",
  "parent",
]);

type MembershipRow = {
  id: string;
  organization_id: string;
  branch_id: string | null;
  role: string;
};

type BranchRef = { id: string; name: string };

/** Üyelik satırı, kurum ve şube gömülü (PostgREST gömmesi, tek istek). */
type MembershipWithOrganizationRow = MembershipRow & {
  uye_sube: BranchRef | null;
  organization: {
    name: string;
    code: number | null;
    archived_at: string | null;
    varsayilan_sube: BranchRef[] | null;
  } | null;
};

export function isEducationRole(value: string): value is EducationRole {
  return educationRoles.has(value as EducationRole);
}

function displayNameFromUser(user: User): string {
  const metadataName = user.user_metadata.full_name;

  if (typeof metadataName === "string" && metadataName.trim()) {
    return metadataName.trim();
  }

  return user.email?.split("@")[0] || "ORBIT Kullanıcısı";
}

/**
 * Kullanıcının aktif kurum üyeliğini çözer. Üyelik yoksa `null` döner; bu bir
 * hata değildir, platform operatörünün tasarım gereği üyeliği yoktur.
 */
async function loadMembershipIdentity(
  userId: string
): Promise<{ identity: MembershipIdentity; closed: boolean } | null> {
  // Kurum ve şube aynı istekte gömülü gelir (2026-12-07, demo açılışı):
  // eskiden üyelikten sonra ikinci bir tur (kurum + şube) bekleniyordu; yavaş
  // bağlantıda girişe bir gidiş-dönüş ekliyordu. Gömme aynı oturumla, aynı
  // RLS kurallarıyla okunur. İki yabancı anahtar ipucu zorunlu: üyelik ile
  // kurum arasında ikinci bir ilişki (`question_recipient_membership_id`) var.
  // `varsayilan_sube` yalnız kurumun arşivlenmemiş varsayılan şubesidir.
  const { data: membership, error: membershipError } = await supabase
    .from("organization_memberships")
    .select(
      "id, organization_id, branch_id, role, " +
        "uye_sube:branches!organization_memberships_branch_organization_fkey(id, name), " +
        "organization:organizations!organization_memberships_organization_id_fkey(name, code, archived_at, varsayilan_sube:branches(id, name))"
    )
    .eq("user_id", userId)
    .eq("status", "active")
    .eq("organization.varsayilan_sube.is_default", true)
    .is("organization.varsayilan_sube.archived_at", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<MembershipWithOrganizationRow>();

  if (membershipError) {
    throw new Error("Kurum üyeliği doğrulanamadı. Lütfen tekrar deneyin.", {
      cause: membershipError,
    });
  }

  if (!membership) {
    return null;
  }

  // Rol veritabanından geliyor ama yine de doğrulanıyor: beklenmeyen bir değer
  // sessizce yetki gibi davranmamalı.
  if (!isEducationRole(membership.role)) {
    throw new Error("Kurum üyeliğindeki rol tanınmadı.");
  }

  // Kurum okunamadıysa (RLS gizledi ya da satır yok) eskisi gibi kilitli
  // tarafta kalınır: kimlik yarım kurulmaz.
  const organization = membership.organization;
  if (!organization) {
    throw new Error("Kurum veya şube bilgisi güvenli şekilde yüklenemedi.");
  }
  // Şubeye bağlı üye kendi şubesini, kurum geneli üye varsayılan şubeyi görür.
  const branch = membership.branch_id
    ? membership.uye_sube
    : (organization.varsayilan_sube?.[0] ?? null);
  if (membership.branch_id && !branch) {
    throw new Error("Kurum veya şube bilgisi güvenli şekilde yüklenemedi.");
  }

  return {
    identity: {
      membershipId: membership.id,
      role: membership.role,
      organizationId: membership.organization_id,
      organizationName: organization.name,
      organizationCode: organization.code,
      branchId: branch?.id ?? membership.branch_id,
      branchName: branch?.name ?? null,
      orgWide: membership.branch_id === null,
    },
    closed: Boolean(organization.archived_at),
  };
}

/**
 * Kurum platform operatörü tarafından kapatıldığında (ana plan 2.5,
 * 2026-10-25) gösterilen cümle. Kilit sunucuda: kapalı kurumun kullanıcısı
 * hiçbir tablodan satır okuyamaz (`current_user_must_change_password`). Bu
 * kontrol yalnız kullanıcıya boş bir panel ya da yanlış bir "şifrenizi
 * değiştirin" ekranı yerine doğru sebebi göstermek içindir.
 */
export const ORGANIZATION_CLOSED_MESSAGE =
  "Kurumunuzun ORBIT kullanımı kapatıldı. Bilgi için kurumunuzla iletişime geçin.";

/**
 * Kullanıcının platform operatörlüğünü çözer. Operatör değilse `null` döner.
 *
 * Sorgu kullanıcının kendi oturumuyla yapılır; `platform_operators` üzerindeki
 * RLS, operatör olmayan birine hiçbir satır göstermez. Bu nedenle "operatör
 * değil" ile "satır yok" aynı sonuca varır ve ayrıcalıklı bir istemci
 * gerekmez.
 */
async function loadPlatformOperatorIdentity(
  userId: string
): Promise<PlatformOperatorIdentity | null> {
  const { data, error } = await supabase
    .from("platform_operators")
    .select("role")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle<{ role: "owner" | "operator" }>();

  if (error) {
    throw new Error("Platform yetkisi doğrulanamadı. Lütfen tekrar deneyin.", {
      cause: error,
    });
  }

  return data ? { role: data.role } : null;
}

type ProfileRow = {
  display_name: string | null;
  must_change_password: boolean;
  password_expires_at: string | null;
  recovery_email: string | null;
  show_updates_on_login: boolean | null;
};

/**
 * İki deneme arasındaki bekleme. Gecikmesiz bir tekrar, aynı milisaniyede aynı
 * hataya çarpar ve hiçbir şey kazandırmaz; bu kadarlık bir pay bağlantının
 * toparlanmasına yeter ve yalnızca hata yolunda ödenir.
 */
const PROFILE_RETRY_DELAY_MS = 300;

function readProfileRow(userId: string) {
  return supabase
    .from("profiles")
    .select(
      // "Gelişmeler" tercihi de burada okunur; ayrı bir profil isteği
      // girişte ikinci kez gidiyordu (T3 son test, 2026-12-19).
      "display_name, must_change_password, password_expires_at, recovery_email, show_updates_on_login"
    )
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
}

/**
 * Profil satırını okur. Geçici ağ hatalarına ve soğuk başlangıç dalgalanmalarına
 * karşı bir kez sessizce yeniden dener. Yeniden deneme yalnızca hata (`error`)
 * durumunda çalışır; satırın bulunamaması (boş dönmesi) geçici bir arıza olmadığı
 * için tekrar denenmez.
 */
async function fetchProfileWithRetry(userId: string) {
  const result = await readProfileRow(userId);

  if (!result.error) {
    return result;
  }

  await new Promise(resolve =>
    globalThis.setTimeout(resolve, PROFILE_RETRY_DELAY_MS)
  );

  return readProfileRow(userId);
}

/**
 * Oturumu açık kullanıcının kimliğini çözer.
 *
 * İki eksen de sorgulanır ve ikisi birden boşsa hata fırlatılır. Yalnızca
 * üyeliğe bakılsaydı, tasarım gereği üyeliği olmayan platform operatörü giriş
 * yapar yapmaz oturumdan atılırdı.
 */
export async function loadAuthenticatedIdentity(
  user: User
): Promise<AuthIdentity> {
  // Profil yalnız kullanıcı kimliğine bağlıdır; üyeliği beklemesi bir tam
  // gidiş-dönüş kaybettiriyordu (2026-12-06 ölçümü: demoda ~0,4 sn, canlıda
  // ~0,15 sn). Sonuç yine üyelik/operatör denetiminden sonra kullanılır.
  const [resolvedMembership, platformOperator, profileResult] =
    await Promise.all([
      loadMembershipIdentity(user.id),
      loadPlatformOperatorIdentity(user.id),
      fetchProfileWithRetry(user.id),
    ]);

  // Operatör kapalı kurum yüzünden kilitlenmez (sunucu da öyle); yalnız o
  // kurumun paneli ona gösterilmez.
  if (resolvedMembership?.closed && !platformOperator) {
    throw new Error(ORGANIZATION_CLOSED_MESSAGE);
  }
  const membership = resolvedMembership?.closed
    ? null
    : (resolvedMembership?.identity ?? null);

  if (!membership && !platformOperator) {
    throw new Error(
      "Bu hesap için aktif bir ORBIT kurum üyeliği veya platform yetkisi bulunamadı."
    );
  }

  // Profil okunamazsa (ağ hatası veya eksik satır) fail-closed kalınarak
  // "unresolved" durumuna geçilir. Bu durum panele girişi engeller (K-04),
  // ancak kullanıcının şifresini değiştirmeye zorlanması yerine bilgilendirme
  // ve tekrar deneme ekranına düşmesini sağlar.
  const passwordLock = profileResult.data
    ? profileResult.data.must_change_password
      ? "required"
      : "clear"
    : "unresolved";

  // Kurtarma e-postası bilgisi profil tablosundan çözülür. Profil okunamadıysa
  // "kurtarma yöntemi yok" demek yanlış bir iddia olacağı için (K-03 / K-04)
  // durum "unresolved" olarak işaretlenir.
  const recoveryChannel = profileResult.data
    ? profileResult.data.recovery_email &&
      profileResult.data.recovery_email.trim().length > 0
      ? "configured"
      : "missing"
    : "unresolved";

  const recoveryEmail = profileResult.data?.recovery_email?.trim() || null;

  return {
    userId: user.id,
    displayName:
      profileResult.data?.display_name?.trim() || displayNameFromUser(user),
    demo: false,
    passwordLock,
    passwordExpiresAt: profileResult.data?.password_expires_at ?? null,
    recoveryChannel,
    recoveryEmail,
    showUpdatesOnLogin: profileResult.data
      ? (profileResult.data.show_updates_on_login ?? true)
      : undefined,
    membership,
    platformOperator,
  };
}
