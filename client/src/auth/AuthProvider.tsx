import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/auth-js";
import type { EducationRole } from "@/components/educationAccess";
import { demoRoleNames } from "@/components/education/roleMeta";
import {
  arrivedWithRecoveryLink,
  supabase,
  supabaseConfigured,
} from "@/lib/supabaseClient";
import { toast } from "sonner";
import { AuthContext } from "./AuthContext";
import { clearLastActivity, resolveIdleTracking } from "./idleTimeout";
import { useIdleTimeout } from "./useIdleTimeout";
import { loadAuthenticatedIdentity } from "./authService";
import { appOfflineCopy } from "@/lib/offlineCopy/offlineCopy";
import { resolveSessionEvent } from "./sessionEvents";
import { isDemoMode } from "./runtime";
import { revokeParkedSession } from "./accountLinkService";
import type {
  AuthIdentity,
  AuthProviderProps,
  LoginInput,
  SignInOutcome,
} from "./types";
import { recordOwnPasswordChange } from "./passwordChange";
import { requestPasswordResetLink } from "./recoveryService";
import { LoginFailedError, loginFailureKind } from "./loginErrors";
import {
  guardianLoginEmail,
  looksLikeFirstLoginCode,
  looksLikePhone,
  signInWithFirstLoginCode,
} from "./firstLoginService";
import { classifyQueryError } from "@/lib/queryRetry";
import { forgetClassStaffNames } from "@/education/classStaffNames";
import {
  sessionNeedsSecondFactor,
  verifySignInCode,
} from "./secondFactorService";

/**
 * Kimlik okunamadığında sebep sunucunun geçici yokluğu mu (R1, 2026-12-04).
 * Öyleyse kullanıcı giriş ekranına atılmaz: oturum duruyor, sunucu dönünce
 * kimlik kendiliğinden okunur. Yetki reddi ya da bilinmeyen hata eskisi gibi
 * kimliği temizler (fail-closed).
 */
function isServiceUnavailable(error: unknown): boolean {
  const kind = classifyQueryError(error);
  return kind === "transient" || kind === "slow";
}

/** Sunucu yokken kimliği yeniden okuma aralığı: 5–15 sn, rastgele. */
function identityRetryDelayMs(): number {
  return 5000 + Math.round(Math.random() * 10_000);
}

function createDemoIdentity(role: EducationRole): AuthIdentity {
  return {
    userId: `demo-${role}`,
    displayName: demoRoleNames[role],
    demo: true,
    // Demo modunda kilit yok; satış sunumunda şifre değiştirme ekranı çıkmaz.
    passwordLock: "clear",
    passwordExpiresAt: null,
    // Demo hesabının gerçek bir kurtarma adresi yok ve olamaz. "missing"
    // bugün canlıdaki her hesap için de doğru; sunumda görülen uyarı gerçek
    // üründe görülenle aynı.
    recoveryChannel: "missing",
    recoveryEmail: null,
    membership: {
      membershipId: `demo-membership-${role}`,
      role,
      organizationId: "demo-organization",
      organizationName: "Trakya pilotu",
      organizationCode: null,
      branchId: "demo-branch",
      branchName: "Çorlu Şube",
      orgWide: true,
    },
    // Demo kimliği hiçbir zaman platform operatörü değildir; demo modu satış
    // sunumu içindir ve kurum kurma yetkisi taşımaz.
    platformOperator: null,
  };
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [identity, setIdentity] = useState<AuthIdentity | null>(null);
  // Başlangıç değeri burada TÜRETİLİYOR, efekt içinde düzeltilmiyor.
  // Supabase yapılandırılmamışsa beklenecek bir şey yok; bunu efektte
  // `setLoading(false)` ile söylemek bir render turu daha üretiyordu.
  const [loading, setLoading] = useState(!isDemoMode && supabaseConfigured);
  // Sayfaya bir kurtarma bağlantısıyla gelindiyse bayrak baştan açılır;
  // PASSWORD_RECOVERY olayı beklenirken ekranın "bağlantı geçersiz" gösterip
  // sonra forma dönmesini engeller.
  const [passwordRecovery, setPasswordRecovery] = useState(
    !isDemoMode && arrivedWithRecoveryLink
  );

  // onAuthStateChange geri çağrımı bir kez kurulur; içeriden güncel değeri
  // okuyabilmek için state yerine ref kullanılıyor. Aksi halde abonelik her
  // değişimde yeniden kurulur ve olaylar kaçabilirdi.
  const recoveringRef = useRef(!isDemoMode && arrivedWithRecoveryLink);

  const setRecovering = useCallback((value: boolean) => {
    recoveringRef.current = value;
    setPasswordRecovery(value);
  }, []);

  // En son BAŞARIYLA çözülmüş erişim jetonu. Aynı jeton için kimliği ikinci
  // kez okumamak içindir (#145). Kararı `resolveSessionEvent` veriyor; burada
  // yalnızca ölçüt tutuluyor.
  //
  // Yalnızca başarılı okumadan SONRA yazılıyor: başarısız bir deneme jetonu
  // işaretleseydi, tek bir ağ hatası kimliği o oturum boyunca kalıcı olarak
  // eksik bırakırdı ve hiçbir olay onu tazeleyemezdi.
  const resolvedTokenRef = useRef<string | null>(null);

  // Okuması ŞU AN süren jeton. `resolvedTokenRef` tek başına yetmiyordu ve
  // bu ölçüldü (#221): o değer `await`'ten sonra yazılıyor, oysa `signIn`
  // sırasında `SIGNED_IN` olayı okuma bitmeden geliyor ve kimlik ikinci kez
  // okunuyordu. Bu ref okumanın BAŞINDA yazılır, sonunda — başarılı da olsa
  // başarısız da olsa — temizlenir.
  const pendingTokenRef = useRef<string | null>(null);

  // Çözüm isteklerinin sayacı. Kimlik çözümü asenkron sürerken araya yeni bir
  // oturum veya çıkış girdiğinde bayat sonucun yazılmasını engeller (#213).
  const identityRequestIdRef = useRef(0);

  const queryClient = useQueryClient();
  const currentUserIdRef = useRef<string | null>(null);

  // Sunucu geçici olarak yanıt vermediği için kimlik okunamadı (R1). Bu
  // sırada oturum açık kalır, ekran "sistem yanıt vermiyor" der ve okuma
  // arka planda rastgele aralıkla yinelenir.
  const [serviceUnavailable, setServiceUnavailable] = useState(false);

  // İki adımlı giriş (C2a): şifre doğru, kod bekleniyor. Kimlik bu sırada
  // okunmaz — veritabanı da kodsuz oturumu kilitli sayıyor.
  const [secondFactorPending, setSecondFactorPending] = useState(false);
  const identityRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const cancelIdentityRetry = useCallback(() => {
    if (identityRetryTimerRef.current) {
      clearTimeout(identityRetryTimerRef.current);
      identityRetryTimerRef.current = null;
    }
  }, []);

  const applyIdentity = useCallback(
    async (session: Session, forcedRequestId?: number) => {
      const requestId = forcedRequestId ?? ++identityRequestIdRef.current;
      pendingTokenRef.current = session.access_token;

      try {
        // C2a: kod girilmeden kimlik okunmaz. Jeton "çözülmüş" işaretlenir;
        // kod doğrulanınca oturum yeni (aal2) jetonla döner ve yeniden okunur.
        if (sessionNeedsSecondFactor(session)) {
          if (requestId !== identityRequestIdRef.current) return;
          if (currentUserIdRef.current !== session.user.id) {
            queryClient.clear();
            forgetClassStaffNames();
          }
          currentUserIdRef.current = session.user.id;
          setIdentity(null);
          setSecondFactorPending(true);
          resolvedTokenRef.current = session.access_token;
          cancelIdentityRetry();
          setServiceUnavailable(false);
          return;
        }

        const nextIdentity = await loadAuthenticatedIdentity(session.user);

        // Çözüm sürerken kullanıcı çıkış yapmış veya yeni bir oturum başlamışsa
        // sonuç bayattır. İkisi birden atlanmalı: `resolvedTokenRef` yazılırsa
        // sonraki gerçek olay `skip-resolved` olarak yutulurdu (#213).
        if (requestId !== identityRequestIdRef.current) {
          return;
        }

        // Çözülen kimliğin kullanıcı kimliği değiştiğinde (ör. hesap değiştirildiğinde
        // veya aynı kurumdaki öğretmen -> veli geçişinde) önceki hesaba ait önbelleğin
        // sonraki hesaba sızmaması için React Query önbelleği YENİ KİMLİK
        // YERLEŞMEDEN ÖNCE tamamen temizlenir (#302, v1.4-17 Rev 1).
        if (
          currentUserIdRef.current &&
          currentUserIdRef.current !== nextIdentity.userId
        ) {
          queryClient.clear();
          forgetClassStaffNames();
        }
        currentUserIdRef.current = nextIdentity.userId;

        setIdentity(nextIdentity);
        setSecondFactorPending(false);
        resolvedTokenRef.current = session.access_token;
        cancelIdentityRetry();
        setServiceUnavailable(false);
        // Tarayıcı kopyası (R1b-1): bu kişinin son verisi geri yüklenir,
        // başka kişilerinki silinir; kilitli hesap ve operatör için tutulmaz.
        void appOfflineCopy.begin(
          queryClient,
          nextIdentity,
          session.access_token
        );
      } finally {
        // Hata halinde de temizleniyor ve bu bilinçli: başarısız bir okuma
        // jetonu "çözülmüş" saymaz, dolayısıyla sonraki olay yeniden dener.
        // Temizlemeseydik tek bir ağ hatası o jetonu kalıcı olarak sessize
        // alırdı. Karşılaştırma, araya yeni bir oturum girmişse yeni sahibin
        // işaretini silmemek için.
        if (pendingTokenRef.current === session.access_token) {
          pendingTokenRef.current = null;
        }
      }
    },
    [queryClient, cancelIdentityRetry]
  );

  const clearIdentity = useCallback(() => {
    // Çıkış yapıldığında sayacı ilerletiyoruz; aksi halde uçuştaki sorgu
    // döndüğünde kendisini hâlâ en güncel istek sanıp çıkmış kullanıcının
    // kimliğini geri yazardı (#213).
    identityRequestIdRef.current++;
    resolvedTokenRef.current = null;
    pendingTokenRef.current = null;
    currentUserIdRef.current = null;
    setIdentity(null);
    setSecondFactorPending(false);
    cancelIdentityRetry();
    setServiceUnavailable(false);

    // Oturum kapandığında veya kimlik sıfırlandığında paylaşılan dershane
    // bilgisayarında bir sonraki kullanıcının önceki kullanıcının verilerini
    // görmemesi için React Query önbelleği tamamen temizlenir (#132, v1.3-00).
    // useQueryClient() sağlayıcı yoksa fırlatır; sessiz bozulma önlenir (K-04).
    queryClient.clear();
    forgetClassStaffNames();
    // Aynı sebeple tarayıcı kopyası da silinir (R1b-1): çıkış, hareketsizlik
    // nedeniyle kapanan oturum, kurtarma ve okunamayan kimlik bu yoldan geçer.
    void appOfflineCopy.end();
  }, [queryClient, cancelIdentityRetry]);

  /**
   * Sunucu yokken kimliği rastgele aralıkla yeniden okur. Başarıda
   * `applyIdentity` bayrağı indirir; sunucu hâlâ yoksa yeniden kurulur;
   * başka bir hata (yetki reddi vb.) kimliği temizler (fail-closed).
   */
  /**
   * Sunucu yokken kişinin tarayıcıdaki kimlik kopyasını yerleştirir (R1b-1).
   * Kopya yalnız aynı kişiye, 12 saat içinde, kilitsiz kurum üyesine ve
   * iki adımlı girişte ikinci kod girilmiş oturuma açılır (`policy.ts`).
   * Araya başka bir okuma ya da çıkış girdiyse hiçbir şey yapmaz.
   */
  const applyStoredIdentity = useCallback(
    async (session: Session, requestId: number) => {
      const stored = await appOfflineCopy.storedIdentity({
        userId: session.user.id,
        accessToken: session.access_token,
      });
      if (!stored || requestId !== identityRequestIdRef.current) return;
      if (
        currentUserIdRef.current &&
        currentUserIdRef.current !== stored.userId
      ) {
        queryClient.clear();
        forgetClassStaffNames();
      }
      currentUserIdRef.current = stored.userId;
      setIdentity(stored);
      setSecondFactorPending(false);
      void appOfflineCopy.begin(queryClient, stored, session.access_token, {
        fromCopy: true,
      });
    },
    [queryClient]
  );

  const scheduleIdentityRetry = useCallback(() => {
    cancelIdentityRetry();
    const attempt = () => {
      identityRetryTimerRef.current = setTimeout(() => {
        identityRetryTimerRef.current = null;
        void (async () => {
          const { data } = await supabase.auth.getSession();
          if (!data.session) {
            clearIdentity();
            return;
          }
          const requestId = ++identityRequestIdRef.current;
          try {
            await applyIdentity(data.session, requestId);
          } catch (error) {
            if (requestId !== identityRequestIdRef.current) return;
            if (isServiceUnavailable(error)) attempt();
            else clearIdentity();
          }
        })().catch((error: unknown) => {
          // Oturum deposu okunamadı: yine sunucu yokluğu sayılır, yeniden dene.
          if (isServiceUnavailable(error)) attempt();
          else clearIdentity();
        });
      }, identityRetryDelayMs());
    };
    attempt();
  }, [applyIdentity, cancelIdentityRetry, clearIdentity]);

  useEffect(() => cancelIdentityRetry, [cancelIdentityRetry]);

  useEffect(() => {
    if (isDemoMode) {
      return;
    }

    let active = true;

    if (!supabaseConfigured) {
      // `loading` zaten `false` başlıyor (yukarıdaki türetme); burada
      // yapılacak bir şey yok, yalnızca aboneliği kurmadan çıkılıyor.
      return;
    }

    // `getSession()` ile açılış yapılMIYOR ve bu #145'in düzeltmesidir.
    // Öncesinde kimlik iki ayrı yoldan çözülüyordu — burada bir kez,
    // abonelik kurulurken gelen `INITIAL_SESSION` olayıyla bir kez daha — ve
    // her sayfa yenilemesi beş sorgu yerine on istek üretiyordu.
    //
    // Tek yola inmek güvenli, çünkü auth-js (2.112.3) `onAuthStateChange`
    // abonelik kurar kurmaz `_emitInitialSession` çağırıyor ve o fonksiyon
    // HER yolda geri çağrımı tetikliyor: başarıda oturumla, hatada `null`
    // ile. Olayın hiç gelmediği bir durum yok, dolayısıyla `loading` asılı
    // kalmaz.
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        window.setTimeout(() => {
          if (!active) return;

          const { action, releasesLoading } = resolveSessionEvent({
            event,
            accessToken: session?.access_token ?? null,
            resolvedToken: resolvedTokenRef.current,
            pendingToken: pendingTokenRef.current,
            recovering: recoveringRef.current,
          });

          // Kilit karardan BAĞIMSIZ düşüyor. "Kurtarma sürüyor" dalı olayı
          // yok sayar; kilit karara bağlansaydı kurtarma bağlantısıyla gelen
          // kullanıcı sonsuz spinner görürdü — bugüne kadar o kilidi kaldıran
          // şey, yukarıda kaldırılan `getSession()` yoluydu.
          // Kimliği okunacak bir oturum varsa kilit okuma BİTİNCE kalkar
          // (R1, 2026-12-04): önceden hemen kalkıyordu ve sunucu yanıt
          // vermezken kullanıcı 15 sn giriş formunu görüp çıkış yaptığını
          // sanıyordu. Okuma her yolda biter (süre sınırı var).
          const willApply =
            Boolean(session) &&
            action !== "enter-recovery" &&
            action !== "ignore" &&
            action !== "skip-resolved" &&
            action !== "skip-pending" &&
            action !== "clear";
          if (releasesLoading && !willApply) {
            setLoading(false);
          }

          if (action === "enter-recovery") {
            setRecovering(true);
            clearIdentity();
            return;
          }

          if (
            action === "ignore" ||
            action === "skip-resolved" ||
            action === "skip-pending"
          ) {
            return;
          }

          if (action === "clear") {
            clearIdentity();
            return;
          }

          if (session) {
            // Olay yolu: kimlik okuması hata verirse, YALNIZCA bu istek hâlâ
            // en güncel istekse kimliği sıfırla. Araya çıkış veya yeni bir
            // oturum girmişse bayat hata yeni oturumu sıfırlamamalı (#213 revizyon 1).
            const requestId = ++identityRequestIdRef.current;
            const applied = applyIdentity(session, requestId);
            if (releasesLoading) {
              void applied.then(
                () => setLoading(false),
                () => setLoading(false)
              );
            }
            void applied.catch((error: unknown) => {
              if (requestId !== identityRequestIdRef.current) return;
              // Sunucu geçici olarak yoksa kullanıcı giriş ekranına
              // atılmaz (R1, 2026-12-04): süre sınırı gelmeden önce bu
              // durumda istek hiç bitmiyor, ekran sonsuz "yükleniyor"da
              // kalıyordu; süre sınırıyla birlikte giriş ekranına düşüyordu.
              if (isServiceUnavailable(error)) {
                setServiceUnavailable(true);
                scheduleIdentityRetry();
                // Sayfa kesintide yenilendiyse kişinin 12 saatlik kimlik
                // kopyasıyla uygulama açılır, ekranlar son veriyi gösterir
                // (R1b-1). Bu yalnız görüntüdür: her istek yine sunucuda
                // yetkilendirilir; sunucu dönünce gerçek kimlik yerine geçer.
                void applyStoredIdentity(session, requestId);
                return;
              }
              clearIdentity();
            });
          }
        }, 0);
      }
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [
    applyIdentity,
    applyStoredIdentity,
    clearIdentity,
    scheduleIdentityRetry,
    setRecovering,
  ]);

  const signIn = useCallback(
    async ({
      email,
      password,
      captchaToken,
      loginNumber,
      asGuardian,
    }: LoginInput): Promise<SignInOutcome> => {
      // Demo derlemesinde form yok; giriş rol kartıyla `switchDemoRole`
      // üzerinden yapılır (A2, 2026-12-04, `DemoLoginScreen`).
      if (isDemoMode) {
        throw new Error("Demo sitesinde giriş rol kartlarıyla yapılır.");
      }

      if (!supabaseConfigured) {
        throw new Error(
          "Giriş servisi yapılandırılmamış. Sistem yöneticisine başvurun."
        );
      }

      // G1a: numarayla girip şifre yerine kurumun ilk giriş kodunu yazan
      // kişi. Kod 6 karakter, şifre en az 8 — ikisi karışmaz. Oturum açılınca
      // profil "şifre belirlenmeli" kilidinde olduğu için kişi zorunlu şifre
      // belirleme ekranına düşer.
      //
      // G1b: veli öğrencinin numarasıyla girer. Şifre alanında telefon varsa
      // ilk giriş yolu; yoksa velinin giriş adresi sorulur ve şifreyle
      // aşağıdaki normal girişe devam edilir.
      const guardian = asGuardian === true && Boolean(loginNumber);
      if (
        loginNumber &&
        (guardian
          ? looksLikePhone(password)
          : looksLikeFirstLoginCode(password))
      ) {
        const session = await signInWithFirstLoginCode({
          loginNumber,
          code: password,
          captchaToken,
          asGuardian: guardian,
        });
        try {
          await applyIdentity(session);
        } catch (identityError) {
          await supabase.auth.signOut();
          throw identityError;
        }
        return sessionNeedsSecondFactor(session)
          ? "second-factor"
          : "signed-in";
      }

      const loginEmail =
        guardian && loginNumber
          ? await guardianLoginEmail(loginNumber)
          : email.trim();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
        // A4b: Supabase Bot Protection açıkken jetonsuz giriş reddedilir.
        ...(captchaToken ? { options: { captchaToken } } : {}),
      });

      if (error || !data.user || !data.session) {
        // Sebep ayrılır (deneme sınırı, bağlantı, kesinti); kayıtlı olmayan
        // numara ile yanlış şifre bilerek aynı mesajdır — `loginErrors.ts`.
        const kind = loginFailureKind(
          error,
          typeof navigator === "undefined" ? true : navigator.onLine
        );
        throw new LoginFailedError(
          guardian && kind === "invalid_credentials"
            ? "guardian_no_match"
            : kind
        );
      }

      // Kimlik burada okunuyor, `SIGNED_IN` olayının gelmesi beklenmiyor:
      // okuma başarısız olursa kullanıcı dışarı alınmalı ve hata çağırana
      // ulaşmalı. Olay yolu bunu yapamaz — orada fırlatılan hata kimseye
      // ulaşmaz.
      //
      // Hemen ardından gelen `SIGNED_IN` aynı işi tekrar ETMEZ, çünkü
      // `applyIdentity` jetonu okumaya BAŞLARKEN işaretliyor. Bu yorum
      // 2026-09-09'a kadar aynı şeyi iddia ediyordu ama doğru değildi:
      // işaret `await`'ten sonra konuyordu ve olay okuma bitmeden geldiği
      // için her girişte kimlik iki kez okunuyordu (#221, ölçüldü).
      try {
        await applyIdentity(data.session);
      } catch (identityError) {
        await supabase.auth.signOut();
        throw identityError;
      }
      return sessionNeedsSecondFactor(data.session)
        ? "second-factor"
        : "signed-in";
    },
    [applyIdentity]
  );

  const signOut = useCallback(async () => {
    let revokeError: Error | null = null;
    try {
      await revokeParkedSession();
    } catch (err) {
      revokeError =
        err instanceof Error
          ? err
          : new Error("Park edilmiş oturum kapatılamadı.");
    }

    if (!isDemoMode && supabaseConfigured) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw new Error("Oturum güvenli şekilde kapatılamadı.", {
          cause: error,
        });
      }
    }

    clearLastActivity();
    clearIdentity();
    // Oturumun bildirimleri giriş ekranına taşınmaz (2026-10-15: "Kurtarma
    // e-postası kaydedildi" çıkıştan sonra da görünüyordu).
    toast.dismiss();

    if (revokeError) {
      throw revokeError;
    }
  }, [clearIdentity]);

  const idleTracking = resolveIdleTracking({
    demoMode: isDemoMode,
    sessionLoading: loading,
    signedIn: identity !== null,
  });

  // Hareketsizlik zaman aşımı. Supabase'in sunucu tarafı karşılığı Pro plan
  // gerektirdiği için ücretsiz alternatif; bkz. `idleTimeout.ts`.
  //
  // Demo modunda kapalı; oturum çözülürken ("wait") depoya dokunulmaz (#128).
  useIdleTimeout({
    tracking: idleTracking,
    onExpire: () => {
      void (async () => {
        // Hareketsizlik sayacı ikisini birden kapatır (2026-08-25 kararı / v1.4-17):
        // şifresiz geçiş, iki oturumun aynı anda saklanması demek; sayaç yalnız
        // aktif olanı kapatırsa diğeri açık kalır. Park edilmiş oturum sunucu
        // tarafında da iptal edilir.
        try {
          await revokeParkedSession();
        } catch (err) {
          console.error(
            "[auth] Hareketsizlik zaman aşımında park edilmiş oturum sunucuda kapatılamadı:",
            err
          );
        }

        // `signOut()` hata FIRLATMAZ, hatayı döndürür. Eski kod `.catch` ile
        // yakalamaya çalışıyordu; o zincir hiç çalışmıyordu ve sunucu isteği
        // başarısız olduğunda jeton depoda kalıyordu. Ekran giriş sayfasına
        // dönüyor, sayfa yenilenince oturum geri geliyordu — yani sayacın
        // koruduğu iddia edilen şey korunmuyordu (#143).
        const { error } = await supabase.auth.signOut();

        if (error) {
          console.warn(
            "[auth] Oturum sunucuda kapatılamadı; yerel jeton yine de siliniyor.",
            error
          );
          // Ağ istemez, yalnızca yerel depoyu temizler. Sayacın var olma
          // sebebi bu satırdır: ekranı kilitlemek yetmez, jeton gitmelidir.
          await supabase.auth.signOut({ scope: "local" });
        }

        clearIdentity();
        toast.info("Oturumunuz kapatıldı", {
          description:
            "Uzun süre işlem yapılmadığı için güvenlik amacıyla çıkış yapıldı. Tekrar giriş yapabilirsiniz.",
        });
      })();
    },
  });

  /**
   * Zorunlu ilk şifre değişimini tamamlar.
   *
   * Şifre doğrudan Supabase'e gidiyor; araya bizim sunucu kodumuz girmiyor.
   * Bayrağı da biz temizlemiyoruz — veritabanı tetikleyicisi şifre gerçekten
   * değiştiğinde kendiliğinden düşürüyor. Burada yaptığımız tek şey, düşmüş
   * bayrağı görebilmek için kimliği yeniden okumak.
   *
   * `signOut` YAPILMIYOR. Kurtarma akışından farkı bu: orada kullanıcının
   * şifresini gerçekten bilip bilmediği belirsizdi ve yeniden giriş bir
   * doğrulamaydı. Burada kullanıcı zaten geçerli şifresiyle girmiş durumda;
   * onu dışarı atmak gereksiz bir sürtünme olurdu.
   */
  const completeRequiredPasswordChange = useCallback(
    async (newPassword: string) => {
      if (!supabaseConfigured) {
        throw new Error(
          "Giriş servisi yapılandırılmamış. Sistem yöneticisine başvurun."
        );
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(
          "Şifre güncellenemedi. Lütfen tekrar deneyin; sorun sürerse kurum yöneticinize başvurun.",
          { cause: error }
        );
      }

      await recordOwnPasswordChange();

      const { data, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !data.session) {
        // Şifre değişti ama oturum okunamadı. Kullanıcıyı belirsiz bir
        // durumda bırakmak yerine dışarı alıyoruz; yeni şifresiyle girer.
        await supabase.auth.signOut();
        clearLastActivity();
        clearIdentity();
        return;
      }

      // Bu okuma atlanamaz ve jeton ölçütünün kullanıcı ölçütü OLMAMASININ
      // sebebi budur: bayrağı veritabanı tetikleyicisi düşürüyor, düşmüş
      // bayrağı görmenin tek yolu kimliği yeniden okumak. Şifre değişimi
      // oturumu döndürdüğü için jeton yenidir ve okuma gerçekten yapılır.
      await applyIdentity(data.session);
    },
    [applyIdentity, clearIdentity]
  );

  const switchDemoRole = useCallback((role: EducationRole) => {
    if (!isDemoMode) return;
    setIdentity(createDemoIdentity(role));
  }, []);

  const requestPasswordReset = useCallback(
    async (identifier: string, captchaToken?: string | null) => {
      if (isDemoMode) {
        throw new Error(
          "Şifre sıfırlama yalnızca canlı ortamda kullanılabilir. Demoda giriş rol kartlarıyla yapılır."
        );
      }

      if (!supabaseConfigured) {
        throw new Error(
          "Giriş servisi yapılandırılmamış. Sistem yöneticisine başvurun."
        );
      }

      // Bağlantıyı GoTrue değil `request-password-reset` üretir ve kişinin
      // doğrulanmış kurtarma adresine gönderir (2026-10-13, #118): giriş
      // numarasıyla açılan hesapların adresi (`…@orbit.invalid`) posta almaz.
      // Hesabın var olup olmadığı yanıttan anlaşılmaz; yalnız servis hataları
      // yukarı taşınır.
      await requestPasswordResetLink(identifier, captchaToken);
    },
    []
  );

  const completePasswordReset = useCallback(
    async (newPassword: string) => {
      if (!supabaseConfigured) {
        throw new Error(
          "Giriş servisi yapılandırılmamış. Sistem yöneticisine başvurun."
        );
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(
          "Şifre güncellenemedi. Bağlantının süresi dolmuş olabilir; sıfırlama işlemini yeniden başlatın.",
          { cause: error }
        );
      }

      // İz oturum kapanmadan önce yazılır: RPC oturum ister.
      await recordOwnPasswordChange();

      // Yeni şifreyle giriş yapılmasını bilinçli olarak zorunlu kılıyoruz.
      // Kullanıcıyı doğrudan panele almak daha hızlı olurdu, ancak o zaman
      // şifrenin gerçekten çalıştığı doğrulanmamış kalırdı; bu akışın var olma
      // sebebi tam olarak o belirsizliği ortadan kaldırmaktır.
      await supabase.auth.signOut();
      clearIdentity();
      setRecovering(false);
    },
    [clearIdentity, setRecovering]
  );

  const cancelPasswordRecovery = useCallback(async () => {
    if (supabaseConfigured) {
      await supabase.auth.signOut();
    }

    clearIdentity();
    setRecovering(false);
  }, [clearIdentity, setRecovering]);

  /**
   * Oturumu okur ve kimliği yeniden yükler. Profil okuma hatası veya geçici
   * ağ sorunları nedeniyle "unresolved" durumunda kalan ekranlarda kullanıcının
   * işlemi tekrar denemesini sağlar. Hata durumunda hatayı yukarı fırlatır;
   * çağıran bileşen yakalayıp kullanıcıya gösterir, mevcut kimlik bozulmaz.
   */
  const refreshIdentity = useCallback(async () => {
    if (isDemoMode) {
      return;
    }

    if (!supabaseConfigured) {
      throw new Error(
        "Giriş servisi yapılandırılmamış. Sistem yöneticisine başvurun."
      );
    }

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      throw new Error("Oturum doğrulanamadı. Lütfen tekrar giriş yapın.");
    }

    // Elle tazeleme koruma ölçütünden GEÇMEZ ve geçmemelidir: bu akışın var
    // olma sebebi, ağ hatası yüzünden "unresolved" kalmış bir ekranda
    // kullanıcının tekrar denemesidir. Jeton aynı olsa bile okuma yapılır.
    await applyIdentity(data.session);
  }, [applyIdentity]);

  const verifySecondFactor = useCallback(
    async (code: string) => {
      await verifySignInCode(code);
      // Olay (MFA_CHALLENGE_VERIFIED) de gelir; burada beklemek hatayı
      // çağırana ulaştırmak için. Aynı jeton olay yolunda atlanır.
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        throw new Error("Oturum doğrulanamadı. Lütfen tekrar giriş yapın.");
      }
      await applyIdentity(data.session);
    },
    [applyIdentity]
  );

  const value = useMemo(
    () => ({
      identity,
      loading,
      demoMode: isDemoMode,
      passwordRecovery,
      signIn,
      signOut,
      switchDemoRole,
      requestPasswordReset,
      completePasswordReset,
      cancelPasswordRecovery,
      completeRequiredPasswordChange,
      refreshIdentity,
      serviceUnavailable,
      secondFactorPending,
      verifySecondFactor,
    }),
    [
      identity,
      loading,
      passwordRecovery,
      signIn,
      signOut,
      switchDemoRole,
      requestPasswordReset,
      completePasswordReset,
      cancelPasswordRecovery,
      completeRequiredPasswordChange,
      refreshIdentity,
      serviceUnavailable,
      secondFactorPending,
      verifySecondFactor,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
