import type { ReactNode } from "react";
import type { EducationRole } from "@/components/educationAccess";

/**
 * Kurum üyeliğinden gelen kimlik yüzü. Platform operatörünün tasarım gereği
 * yoktur; bkz. `.ai/DECISION_LOG.md` — "Platform operatörü ayrı bir eksendir".
 */
export type MembershipIdentity = {
  membershipId: string;
  role: EducationRole;
  organizationId: string;
  organizationName: string;
  /** Giriş numarasının ilk dört hanesi. */
  organizationCode: number | null;
  branchId: string | null;
  branchName: string | null;
  /**
   * Üyelik gerçekten şubesiz mi (kurumun bütünü). `branchId` ekranda
   * gösterilmek için şubesiz üyeye varsayılan şubeyi taşır; ondan
   * çıkarılamaz (U6, 2026-12-05). Yalnız kullanıcı deneyimi içindir.
   */
  orgWide: boolean;
};

/** Platform operatörlüğünden gelen kimlik yüzü. */
export type PlatformOperatorIdentity = {
  role: "owner" | "operator";
};

/**
 * Kullanıcının ilk şifre değişim kilit durumu:
 * - "required": Profil başarıyla okundu ve geçici şifreyle açılan hesap henüz şifresini değiştirmedi.
 * - "clear": Profil başarıyla okundu ve hesap kilitli değil (kendi şifresini belirlemiş).
 * - "unresolved": Profil okunamadı (ağ hatası veya profil satırı yok). Fail-closed prensibi gereği panele alınmaz.
 */
export type PasswordLockState = "required" | "clear" | "unresolved";

/**
 * Kullanıcının kurtarma kanalı (recovery_email) durumu:
 * - "configured": Profil başarıyla okundu ve doğrulanmış kurtarma e-postası mevcut.
 * - "missing": Profil başarıyla okundu ancak kurtarma e-postası tanımlı değil (null veya boş).
 * - "unresolved": Profil okunamadı (ağ hatası veya profil satırı yok). Durum bilinemiyor (K-03 / K-04).
 */
export type RecoveryChannelState = "configured" | "missing" | "unresolved";

/**
 * Kimlik iki bağımsız eksen taşır ve bir kullanıcı ikisinden birine, hiçbirine
 * veya her ikisine birden sahip olabilir.
 *
 * İkisinden birini diğerine göre öncelikli saymak yerine her ikisi de
 * çözümleniyor; hangi panelin gösterileceğine çağıran taraf karar veriyor.
 * Öncelik kuralı koysaydık, hem kurum üyesi hem operatör olan bir kişi
 * diğer panele hiç ulaşamazdı — ki test kurumu silinene kadar (Faz F) kurucu
 * ekip üyesi tam olarak bu durumda olacak.
 */
export type AuthIdentity = {
  userId: string;
  displayName: string;
  demo: boolean;
  /**
   * Kullanıcının ilk şifre değişim kilit durumu.
   *
   * Bayrağın tek doğruluk kaynağı `profiles` tablosudur; istemci onu yalnızca
   * OKUR. Kullanıcı kendi eliyle düşüremez — sütun düzeyi GRANT engelliyor —
   * ve şifre gerçekten değiştiğinde veritabanı tetikleyicisi kendiliğinden
   * düşürüyor. Profil okunamadığında "unresolved" durumuna geçer.
   */
  passwordLock: PasswordLockState;
  /** Geçici şifrenin son geçerlilik anı (ISO). Kilit yoksa veya okunamadıysa `null`. */
  passwordExpiresAt: string | null;
  /**
   * Kullanıcının kurtarma kanalı durumu.
   *
   * `passwordLock` gibi **zorunlu**: isteğe bağlı olsaydı `undefined` dördüncü
   * bir durum olurdu ve üçlü ayrımın varlık sebebi tam olarak bunu önlemek.
   * Her kimlik kuran yer bu alanı bilerek doldurmak zorunda.
   */
  recoveryChannel: RecoveryChannelState;
  /** Kurtarma e-postası adresi. Tanımlı değilse veya okunamadıysa `null`. */
  recoveryEmail: string | null;
  /**
   * Girişte "Gelişmeler" penceresi açılsın mı (4.16); girişteki profil
   * okumasından. Yalnız ilk değerdir: tercih ekranı React Query önbelleğini
   * günceller. Profil okunamadıysa ya da kimlik başka yerden kurulduysa
   * `undefined`: tercih o zaman kendi isteğiyle okunur.
   */
  showUpdatesOnLogin?: boolean;
  /** Aktif kurum üyeliği yoksa `null`. */
  membership: MembershipIdentity | null;
  /** Aktif platform operatörlüğü yoksa `null`. */
  platformOperator: PlatformOperatorIdentity | null;
};

export type SignInOutcome = "signed-in" | "second-factor";

export type LoginInput = {
  email: string;
  password: string;
  /**
   * Giriş numarasıyla girildiyse numaranın kendisi (G1a). Şifre alanında
   * kurumun ilk giriş kodu varsa ilk giriş yolu bunu kullanır.
   */
  loginNumber?: string | null;
  /**
   * G1b: "Veli olarak" seçildi; `loginNumber` öğrencinin numarasıdır. Şifre
   * alanında yalnız rakam varsa telefonla ilk giriş, yoksa velinin şifresi.
   */
  asGuardian?: boolean;
  /**
   * Robot doğrulama jetonu (A4b). Site anahtarı yoksa (yerel, demo) `null`;
   * Supabase'de Bot Protection kapalıyken gönderilse de yok sayılır.
   */
  captchaToken?: string | null;
};

export type AuthContextValue = {
  identity: AuthIdentity | null;
  loading: boolean;
  demoMode: boolean;
  /**
   * Kullanıcı bir şifre sıfırlama bağlantısıyla geldi ve henüz yeni şifresini
   * belirlemedi. Bu sırada oturum teknik olarak açıktır ancak kullanıcı panele
   * alınmaz; aksi halde şifresini hiç belirleyemeden içeri girerdi.
   */
  passwordRecovery: boolean;
  /**
   * Giriş yapar. `"second-factor"`: şifre doğru ama kişi iki adımlı girişi
   * açmış; ekran kod isteyecek (C2a). Giriş ekranı "Hoş geldiniz" demez.
   */
  signIn: (input: LoginInput) => Promise<SignInOutcome>;
  signOut: () => Promise<void>;
  switchDemoRole: (role: EducationRole) => void;
  /**
   * Giriş numarası ya da e-posta için şifre sıfırlama bağlantısı ister.
   * Bağlantı doğrulanmış kurtarma adresine gider; hesabın kayıtlı olup
   * olmadığını sızdırmaz.
   */
  requestPasswordReset: (
    identifier: string,
    captchaToken?: string | null
  ) => Promise<void>;
  /** Yeni şifreyi kaydeder ve oturumu kapatır; kullanıcı yeni şifresiyle giriş yapar. */
  completePasswordReset: (newPassword: string) => Promise<void>;
  /** Şifre belirlemeden vazgeçildiğinde kurtarma oturumunu kapatır. */
  cancelPasswordRecovery: () => Promise<void>;
  /**
   * Zorunlu ilk şifre değişimini tamamlar ve kimliği yeniler.
   * Kurtarma akışından farkı: oturum kapatılmaz, kullanıcı içeride kalır.
   */
  completeRequiredPasswordChange: (newPassword: string) => Promise<void>;
  /**
   * Oturumu ve kimlik bilgilerini yeniden okur. Bilgi okuma hatası alan kilit
   * ekranında kullanıcının işlemi tekrar denemesini sağlar.
   */
  refreshIdentity: () => Promise<void>;
  /**
   * Oturum açık ama kimlik okunamıyor, çünkü sunucu geçici olarak yanıt
   * vermiyor (R1, 2026-12-04). Kimlik arka planda yeniden okunuyor; ekran
   * giriş formu yerine "sistem yanıt vermiyor" gösterir.
   */
  serviceUnavailable: boolean;
  /**
   * Şifre doğru, ama kişi iki adımlı girişi açmış ve kodu henüz girmedi
   * (C2a, 2026-12-11). Oturum açıktır, kimlik okunmaz; ekran kod ister.
   */
  secondFactorPending: boolean;
  /** Girişteki 6 haneli kodu doğrular; başarıda kimlik okunur. */
  verifySecondFactor: (code: string) => Promise<void>;
};

export type AuthProviderProps = {
  children: ReactNode;
};
