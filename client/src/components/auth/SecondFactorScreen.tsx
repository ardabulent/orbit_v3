import { useState } from "react";
import type { FormEvent } from "react";
import { ChevronRight } from "lucide-react";
import {
  AuthField,
  AuthShell,
  authButtonClassName,
  authInputClassName,
} from "./AuthShell";

/**
 * İki adımlı girişin kod ekranı (C2a, 2026-12-11). Şifre doğru girildi;
 * kişi iki adımlı girişi açtığı için Authenticator uygulamasındaki 6 haneli
 * kod isteniyor.
 *
 * Bu ekran bir güvenlik sınırı değildir: kodsuz oturum veritabanında zaten
 * kilitli (`current_user_must_change_password()`).
 */
export function SecondFactorScreen({
  onSubmit,
  onSignOut,
}: {
  /** Kodu doğrular. Hata fırlatırsa mesajı ekranda gösterilir. */
  onSubmit: (code: string) => Promise<void>;
  onSignOut: () => void;
}) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onSubmit(code);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Kod doğrulanamadı."
      );
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Doğrulama kodu"
      description="Hesabınızda iki adımlı giriş açık. Telefonunuzdaki doğrulama uygulamasında ORBIT için görünen 6 haneli kodu girin."
      footer={
        <button
          type="button"
          onClick={onSignOut}
          className="font-bold text-slate-500 hover:text-slate-700"
        >
          Çıkış yap
        </button>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <AuthField label="6 haneli kod">
          <input
            id="iki-adim-kodu"
            value={code}
            onChange={event =>
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            placeholder="123456"
            className={`${authInputClassName} text-center font-mono text-[20px] tracking-[0.4em]`}
          />
        </AuthField>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 p-3 text-[12px] font-semibold leading-5 text-rose-700"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading || code.length !== 6}
          className={authButtonClassName}
        >
          {loading ? "Doğrulanıyor…" : "Doğrula"}
          <ChevronRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-5 text-[11px] leading-5 text-slate-500">
        Telefonunuz yanınızda değilse ya da uygulamayı sildiyseniz
        destek@orbitk12.com adresine yazın; kimliğiniz doğrulandıktan sonra iki
        adımlı giriş sıfırlanır.
      </p>
    </AuthShell>
  );
}
