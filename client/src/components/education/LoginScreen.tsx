import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { OrbitMark } from "@/components/OrbitMark";
import { Link } from "wouter";
import { ChevronRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import type { LoginInput, SignInOutcome } from "@/auth/types";
import { resolveLoginIdentifier } from "@/auth/loginIdentifier";
import {
  LoginFailedError,
  hasFieldErrors,
  loginFailureMessage,
  validateLoginForm,
} from "@/auth/loginErrors";
import type { LoginFieldErrors } from "@/auth/loginErrors";
import {
  AuthAlert,
  AuthFieldError,
  authButtonClassName,
  authInputClassName,
} from "@/components/auth/AuthShell";
import {
  HUMAN_CHECK_PENDING_TEXT,
  useHumanCheck,
} from "@/components/auth/useHumanCheck";
import {
  LoginFirstTimeNote,
  LoginMobileHero,
  LoginShowcasePanel,
} from "./LoginShowcase";

/**
 * Canlı giriş ekranı. Demo derlemesi bunu çizmez; demo girişi
 * `DemoLoginScreen.tsx`'tedir (A2, 2026-12-04). Önceden demo dalları
 * (rol kartları, hazır doldurulmuş demo şifresi) bu dosyanın içindeydi.
 */
export function EducationLoginScreen({
  onLogin,
}: {
  onLogin: (input: LoginInput) => Promise<SignInOutcome | void>;
}) {
  const [identifier, setIdentifier] = useState("");
  // G1b: veli, velisi olduğu öğrencinin numarasıyla girer.
  const [asGuardian, setAsGuardian] = useState(false);
  const [password, setPassword] = useState("");

  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [failure, setFailure] = useState<{
    title: string;
    detail?: string;
    suggestReset: boolean;
  } | null>(null);
  const [capsLock, setCapsLock] = useState(false);
  // A4b: robot doğrulaması; site anahtarı yoksa kapalı. Karar sunucuda
  // (Supabase Bot Protection), bu yalnız jetonu alır.
  const humanCheck = useHumanCheck("giris");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);

    // Yalnız biçim (boş alan, 8 hane); hiçbir şey sunucuya sorulmaz.
    const errors = validateLoginForm(identifier, password, asGuardian);
    setFieldErrors(errors);
    if (hasFieldErrors(errors)) return;

    if (humanCheck.enabled && !humanCheck.token) {
      setFailure({
        title: humanCheck.problem ?? HUMAN_CHECK_PENDING_TEXT,
        suggestReset: false,
      });
      return;
    }

    setLoading(true);

    try {
      // Girdi burada çözümleniyor: 8 haneli numara sentetik adrese çevrilir,
      // `@` içeren her şey e-posta kabul edilir. Çözümlenemezse Supabase'e
      // olduğu gibi gönderiliyor — kendi hata mesajımızı üretmek, hangi
      // numaraların var olduğunu sızdırırdı.
      const resolved = resolveLoginIdentifier(
        asGuardian ? identifier.replace(/\s/g, "") : identifier
      );

      const sonuc = await onLogin({
        email: resolved ? resolved.email : identifier.trim(),
        password,
        loginNumber:
          resolved && resolved.kind === "number" ? resolved.loginNumber : null,
        captchaToken: humanCheck.token,
        asGuardian,
      });
      // İki adımlı girişte (C2a) kod henüz girilmedi; karşılama kodla gelir.
      if (sonuc !== "second-factor") toast.success("Hoş geldiniz");
    } catch (error) {
      // Hata formun içinde, kullanıcı düzeltene kadar durur (Y5). Giriş
      // sonrası kimlik okuma hataları (`authService`) kendi Türkçe
      // cümleleriyle gelir.
      if (error instanceof LoginFailedError) {
        setFailure(loginFailureMessage(error.kind));
      } else {
        setFailure({
          title: "Giriş tamamlanamadı.",
          detail:
            error instanceof Error
              ? error.message
              : "Lütfen bilgilerinizi kontrol edip tekrar deneyin.",
          suggestReset: false,
        });
      }
    } finally {
      setLoading(false);
      // Jeton tek kullanımlık: başarısız denemeden sonra yenisi gerekir.
      humanCheck.reset();
    }
  };
  const trackCapsLock = (event: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState("CapsLock"));
  return (
    // Telefonda (lg altı) koyu üst bant + beyaz yaprak; bilgisayarda kart ve
    // sağ panel (Y5, kurum sahibinin seçimi "A · Koyu üst bant").
    <main className="flex min-h-screen flex-col overflow-hidden bg-white lg:block lg:bg-[#eef7ff] lg:px-10 lg:py-4 [@media(max-height:720px)]:lg:py-3">
      <LoginMobileHero />
      <div className="relative -mt-6 flex flex-1 flex-col lg:mx-auto lg:mt-0 lg:min-h-[calc(100vh-2rem)] lg:max-w-[1200px]">
        <header className="hidden items-center gap-2.5 lg:flex">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 p-2">
            <OrbitMark
              inverted
              priority
              className="h-full w-full object-contain"
            />
          </span>
          <div>
            <p className="font-orbit text-[20px] font-extrabold tracking-[-.06em] text-slate-900">
              ORBIT
            </p>
            <p
              lang="en"
              className="-mt-1 text-[9px] font-bold uppercase tracking-[.16em] text-blue-600"
            >
              Education
            </p>
          </div>
        </header>
        <section className="flex-1 rounded-t-[24px] bg-white lg:my-auto lg:grid lg:flex-none lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:overflow-hidden lg:rounded-[28px] lg:border lg:border-white/80 lg:shadow-[0_26px_80px_rgba(75,135,180,.18)]">
          <div className="px-6 pb-8 pt-7 sm:px-10 lg:p-12">
            <h1 className="font-display text-[24px] font-extrabold tracking-[-.04em] text-slate-950 lg:hidden">
              Giriş yapın
            </h1>
            <div className="hidden lg:block">
              <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-blue-600">
                Eğitim kurumunuz için ortak çalışma alanı
              </p>
              <h1 className="mt-3 font-display text-[38px] font-extrabold tracking-[-.06em] text-slate-950">
                İyi eğitim, iyi takip ile başlar.
              </h1>
              {/*
                Önceki cümle "herkes yalnızca kendisine ait çalışma alanını
                görür" diyordu; olması gereken bir şeyi özellik gibi sunuyordu
                (kurum sahibi, 2026-12-04).
              */}
              <p className="mt-3 max-w-md text-[13px] leading-6 text-slate-500">
                Kurumunuzun verdiği giriş numarası ve şifreyle girin.
              </p>
            </div>
            <form onSubmit={submit} noValidate className="mt-7 space-y-4">
              <div
                role="radiogroup"
                aria-label="Giriş türü"
                className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                {(
                  [
                    [false, "Kendi hesabım"],
                    [true, "Veli olarak"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={asGuardian === value}
                    onClick={() => {
                      setAsGuardian(value);
                      setFieldErrors({});
                      setFailure(null);
                    }}
                    className={`min-h-10 rounded-lg text-[13px] font-bold transition-colors ${
                      asGuardian === value
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-bold text-slate-600 sm:text-[12px]">
                  {asGuardian
                    ? "Öğrencinin giriş numarası"
                    : "Giriş numarası veya e-posta"}
                </span>
                {/*
                  `type="email"` DEĞİL. Tarayıcı doğrulaması `10011000` girdisini
                  "@ eksik" diye reddediyordu ve numarayla giriş hiç mümkün
                  olmuyordu. Tek alan iki biçimi birden kabul ediyor; ayrımı
                  `resolveLoginIdentifier` yapıyor. Aynı sebeple rakam
                  klavyesi açılmaz: e-posta da yazılabilmeli.
                */}
                <input
                  value={identifier}
                  onChange={event => {
                    setIdentifier(event.target.value);
                    setFieldErrors(current => ({
                      ...current,
                      identifier: undefined,
                    }));
                  }}
                  type="text"
                  inputMode={asGuardian ? "numeric" : "text"}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="10011000"
                  aria-invalid={fieldErrors.identifier ? true : undefined}
                  aria-describedby={
                    fieldErrors.identifier
                      ? "giris-numara-hata"
                      : "giris-numara-ipucu"
                  }
                  className={authInputClassName}
                />
                {fieldErrors.identifier ? (
                  <AuthFieldError
                    id="giris-numara-hata"
                    message={fieldErrors.identifier}
                  />
                ) : (
                  <span
                    id="giris-numara-ipucu"
                    className="mt-1.5 block text-[12px] leading-4 text-slate-500 sm:text-[11px]"
                  >
                    {asGuardian
                      ? "Velisi olduğunuz öğrencinin 8 haneli numarası. İlk girişte şifre yerine kuruma kayıtlı telefonunuzu yazın."
                      : "Size verilen 8 haneli numarayı yazın. E-posta adresi tanımlıysa onunla da giriş yapabilirsiniz."}
                  </span>
                )}
              </label>
              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <label
                    htmlFor="giris-sifre"
                    className="text-[13px] font-bold text-slate-600 sm:text-[12px]"
                  >
                    {asGuardian ? "Şifre ya da telefon" : "Şifre"}
                  </label>
                  <Link
                    href="/sifre-sifirla"
                    className="tap-target text-[13px] font-bold text-blue-600 hover:text-blue-700 sm:text-[12px]"
                  >
                    Şifremi unuttum
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="giris-sifre"
                    value={password}
                    onChange={event => {
                      setPassword(event.target.value);
                      setFieldErrors(current => ({
                        ...current,
                        password: undefined,
                      }));
                    }}
                    onKeyDown={trackCapsLock}
                    onKeyUp={trackCapsLock}
                    onBlur={() => setCapsLock(false)}
                    type={passwordVisible ? "text" : "password"}
                    autoComplete="current-password"
                    aria-invalid={
                      fieldErrors.password || failure?.suggestReset
                        ? true
                        : undefined
                    }
                    aria-describedby={
                      fieldErrors.password ? "giris-sifre-hata" : undefined
                    }
                    className={`${authInputClassName} pr-12`}
                  />
                  <button
                    type="button"
                    aria-label={
                      passwordVisible ? "Şifreyi gizle" : "Şifreyi göster"
                    }
                    onClick={() => setPasswordVisible(value => !value)}
                    className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center text-slate-400 hover:text-slate-600"
                  >
                    {passwordVisible ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <AuthFieldError
                    id="giris-sifre-hata"
                    message={fieldErrors.password}
                  />
                ) : null}
                {capsLock ? (
                  <span className="mt-1.5 block text-[12px] font-semibold text-amber-700">
                    Büyük harf kilidi açık
                  </span>
                ) : null}
              </div>
              {humanCheck.node}
              {failure ? (
                <AuthAlert title={failure.title}>{failure.detail}</AuthAlert>
              ) : null}
              <button disabled={loading} className={authButtonClassName}>
                {loading ? "Giriş yapılıyor" : "Giriş yap"}
                <ChevronRight className="h-4 w-4" />
              </button>
            </form>
            {asGuardian ? null : <LoginFirstTimeNote />}
          </div>
          <LoginShowcasePanel />
        </section>
      </div>
    </main>
  );
}
