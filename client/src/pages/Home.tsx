import { OrbitMark } from "@/components/OrbitMark";
import { EducationLoginScreen } from "@/components/education/LoginScreen";
import { DemoLoginScreen } from "@/components/education/DemoLoginScreen";
import { isDemoMode } from "@/auth/runtime";
import { syntheticEmailFor } from "@/auth/loginIdentifier";
import { DEMO_SITE_PASSWORD, demoSiteAccounts } from "@/auth/demoSiteAccounts";
import { demoRoleNames } from "@/components/education/roleMeta";
import type { EducationRole } from "@/components/educationAccess";

/**
 * Derleme anında belli olan demo bayrağı: canlı derlemede `false`'a katlanır
 * ve demo giriş ekranı pakete hiç girmez (A2; kalıp ve gerekçe
 * `educationData.ts`, kapı `scripts/check-demo-leak.mjs`).
 */
const DEMO_BUILD =
  typeof __ORBIT_DEMO_MODE__ === "boolean" ? __ORBIT_DEMO_MODE__ : isDemoMode;

/**
 * Herkese açık demo sitesi (A2): gerçek uygulama, demo veritabanı. Canlı
 * derlemede `false`'a katlanır; kart hesapları ve şifresi pakete girmez.
 */
const DEMO_SITE =
  typeof __ORBIT_DEMO_SITE__ === "boolean" ? __ORBIT_DEMO_SITE__ : false;

/** Kart adları; yalnız demo sitesi dalında kurulur ki canlı pakete girmesin. */
function demoSiteNames(): Record<EducationRole, string> {
  return Object.fromEntries(
    Object.entries(demoSiteAccounts).map(([role, account]) => [
      role,
      account.name,
    ])
  ) as Record<EducationRole, string>;
}
import { lazy, useEffect } from "react";
import { SecondFactorScreen } from "@/components/auth/SecondFactorScreen";
import { ForcePasswordChangeScreen } from "@/components/auth/ForcePasswordChangeScreen";
import { ProfileUnavailableScreen } from "@/components/auth/ProfileUnavailableScreen";
import { useAuth } from "@/auth/useAuth";
import { Redirect } from "wouter";
import { toast } from "sonner";

// Dershane paneli ayrı parça (2026-10-11): giriş ekranı onu beklemeden açılır.
const loadEducationPlatform = () =>
  import("@/components/education/EducationPlatform");
const EducationPlatform = lazy(() =>
  loadEducationPlatform().then(m => ({
    default: m.EducationPlatform,
  }))
);

export default function Home() {
  const {
    identity,
    loading,
    demoMode,
    passwordRecovery,
    signIn,
    signOut,
    switchDemoRole,
    completeRequiredPasswordChange,
    refreshIdentity,
    serviceUnavailable,
    secondFactorPending,
    verifySecondFactor,
  } = useAuth();

  // Panelin parçası açılışta önden indirilir (2026-12-06 ölçümü: kimlik
  // bitince başlayan indirme demoda ~0,75 sn boşluk bırakıyordu). Oturum
  // yokken de iner: giriş ekranı onu beklemeden açılır, kullanıcı şifresini
  // yazarken arka planda iner ve girişten sonra beklenmez. Bedeli, hiç giriş
  // yapmayan ziyaretçi için ~144 KB (sıkıştırılmış).
  const preloadPanel = loading || Boolean(identity);
  useEffect(() => {
    if (preloadPanel) void loadEducationPlatform();
  }, [preloadPanel]);

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      toast.error("Oturum kapatılamadı", {
        description:
          error instanceof Error
            ? error.message
            : "Lütfen bağlantınızı kontrol edip tekrar deneyin.",
      });
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#eef7ff]">
        <div className="flex items-center gap-3 text-slate-700">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 p-2">
            <OrbitMark inverted className="h-full w-full object-contain" />
          </span>
          <p className="text-sm font-bold">Güvenli oturum yükleniyor…</p>
        </div>
      </main>
    );
  }

  // Davet bağlantıları Site URL'e, yani bu sayfaya düşebilir. Kurtarma
  // sürerken kullanıcıyı giriş formunda bırakmak yerine şifre belirleme
  // ekranına yönlendiriyoruz; aksi halde açık bir oturumu varken tekrar giriş
  // yapmaya çalışır ve şifresini asla belirleyemez.
  if (passwordRecovery) {
    return <Redirect to="/sifre-belirle" />;
  }

  // Oturum açık ama sunucu yanıt vermiyor (R1): giriş formu göstermek
  // kullanıcıya "çıkış yaptınız" demek olurdu. Kimlik arka planda yeniden
  // okunuyor; "Tekrar dene" hemen dener.
  if (!identity && serviceUnavailable) {
    return (
      <ProfileUnavailableScreen
        reason="service"
        onRetry={refreshIdentity}
        onSignOut={() => void handleLogout()}
      />
    );
  }

  // İki adımlı giriş (C2a): şifre doğru, kod bekleniyor. Giriş formundan
  // önce: oturum açık, kişiye "çıkış yaptınız" denmez.
  if (!identity && secondFactorPending) {
    return (
      <SecondFactorScreen
        onSubmit={verifySecondFactor}
        onSignOut={() => void handleLogout()}
      />
    );
  }

  if (!identity) {
    // Demo sitesi ve tarayıcı içi sahte veri: form yok, rol kartıyla
    // girilir (A2).
    if (DEMO_SITE) {
      return (
        <DemoLoginScreen
          names={demoSiteNames()}
          note="Örnek kurum verisi; gerçek kişi yok, siz de gerçek kişi bilgisi girmeyin. Örnek kayıtlar silinemez; her şey her gece sıfırlanır."
          onSelectRole={async role => {
            const email = syntheticEmailFor(demoSiteAccounts[role].loginNumber);
            if (!email) throw new Error("Demo hesabı tanımlı değil.");
            try {
              await signIn({ email, password: DEMO_SITE_PASSWORD });
            } catch {
              throw new Error(
                "Demo girişi şu an yapılamadı. Biraz sonra yeniden deneyin."
              );
            }
          }}
        />
      );
    }
    return DEMO_BUILD && demoMode ? (
      <DemoLoginScreen
        names={demoRoleNames}
        note="Gerçek veri yok; yaptıklarınız yalnız bu tarayıcıda kalır."
        onSelectRole={switchDemoRole}
      />
    ) : (
      <EducationLoginScreen onLogin={signIn} />
    );
  }

  // Profil okunamadığında fail-closed davranışı: kullanıcı panele alınmaz,
  // ancak şifre değiştirmeye zorlanmak yerine bilgilendirme ve tekrar deneme
  // ekranına yönlendirilir.
  if (identity.passwordLock === "unresolved") {
    return (
      <ProfileUnavailableScreen
        onRetry={refreshIdentity}
        onSignOut={() => void handleLogout()}
      />
    );
  }

  // Kilit her şeyden ÖNCE gelir — panel yönlendirmesinden de önce.
  //
  // Sırayı bozup önce yönlendirseydik, hem operatör hem kilitli olan biri
  // panele düşer ve kilidi hiç görmezdi. Geçici şifreyle sınırsız dolaşmak
  // tam olarak kapatmaya çalıştığımız şey.
  //
  // Bu kontrol bir güvenlik sınırı DEĞİLDİR: istemci kodunu yok sayan biri
  // doğrudan API çağırabilir. Sunucu tarafındaki karşılığı
  // `current_user_must_change_password()` ve v1.2'de iş tablolarının RLS
  // politikalarına koşul olarak girecek.
  if (identity.passwordLock === "required") {
    return (
      <ForcePasswordChangeScreen
        displayName={identity.displayName}
        expiresAt={identity.passwordExpiresAt}
        onSubmit={completeRequiredPasswordChange}
        onSignOut={() => void handleLogout()}
      />
    );
  }

  // Platform operatörü panele aittir, dershane paneline değil.
  //
  // Önceden yalnızca "üyeliği yoksa" yönlendiriliyordu ve öncelik kuralı
  // bilinçli olarak konmamıştı; gerekçe, kurucu ekibin test kurumunda üyeliği
  // olmasıydı. Test kurumu kaldırıldığı ve operatörlerin kurum üyeliği
  // bulunmayacağı için o gerekçe ortadan kalktı. Bkz. `DECISION_LOG.md` —
  // "Platform operatörü girişte panele düşer".
  //
  // Kimliğin iki eksenli modeli korunuyor: hem üye hem operatör olan biri
  // dershane paneline menüdeki bağlantıyla ulaşır.
  if (identity.platformOperator || !identity.membership) {
    return <Redirect to="/platform" />;
  }

  return (
    <EducationPlatform
      key={identity.userId}
      initialRole={identity.membership.role}
      displayName={identity.displayName}
      organizationName={identity.membership.organizationName}
      branchName={identity.membership.branchName}
      canSwitchRole={demoMode}
      onRoleChange={switchDemoRole}
      canAccessPlatform={Boolean(identity.platformOperator)}
      onLogout={handleLogout}
    />
  );
}
